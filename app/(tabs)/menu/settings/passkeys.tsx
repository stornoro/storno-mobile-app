import React, { useState, useEffect, useCallback } from 'react';
import { View, ScrollView, StyleSheet, ActivityIndicator } from 'react-native';
import { showToast, confirm } from '../../../../src/utils/feedback';
import { prompt } from '../../../../src/components/ui/PromptDialog';
import { useTranslation } from 'react-i18next';
import { passkeyApi } from '../../../../src/api/passkey';
import { usePasskey } from '../../../../src/hooks/usePasskey';
import { spacing } from '../../../../src/theme';
import { formatDate } from '../../../../src/utils/date';
import { Button, IconButton, ListRow, Section, ThemedText } from '../../../../src/components/ui';
import { Icon } from '../../../../src/components/ui/Icon';
import { useTheme } from '../../../../src/hooks/useTheme';
import type { Passkey } from '../../../../src/types';

export default function PasskeysScreen() {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const { register, isSupported, loading: registerLoading } = usePasskey();
  const [passkeys, setPasskeys] = useState<Passkey[]>([]);
  const [loading, setLoading] = useState(true);
  const [supported, setSupported] = useState(false);

  const fetchPasskeys = useCallback(async () => {
    try {
      const { data } = await passkeyApi.list();
      setPasskeys(data);
    } catch {
      // silently fail
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchPasskeys();
    isSupported().then(setSupported);
  }, []);

  const handleAdd = async () => {
    if (!supported) {
      showToast.error(t('passkeys.title'), t('passkeys.notSupported'));
      return;
    }
    const name = await prompt({
      title: t('passkeys.addPasskey'),
      message: t('passkeys.passkeyName'),
      placeholder: t('passkeys.passkeyName'),
      confirmLabel: t('common.add'),
      validate: (v) => (v.trim() ? null : t('common.error')),
    });
    if (name === null) return;
    try {
      await register(name.trim());
      showToast.success(t('passkeys.title'), t('passkeys.registerSuccess'));
      fetchPasskeys();
    } catch {
      showToast.error(t('passkeys.title'), t('passkeys.registerError'));
    }
  };

  const handleDelete = async (passkey: Passkey) => {
    if (await confirm({
      title: t('passkeys.title'),
      message: t('passkeys.deleteConfirm'),
      confirmLabel: t('common.delete'),
      destructive: true,
    })) {
      try {
        await passkeyApi.remove(passkey.id);
        showToast.success(t('passkeys.title'), t('passkeys.deleteSuccess'));
        fetchPasskeys();
      } catch {
        showToast.error(t('passkeys.title'), t('error.generic'));
      }
    }
  };

  if (loading) {
    return (
      <View style={[styles.centered, { backgroundColor: colors.groupedBackground }]}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  return (
    <ScrollView
      style={{ backgroundColor: colors.groupedBackground }}
      contentContainerStyle={styles.content}
      contentInsetAdjustmentBehavior="automatic"
    >
      <ThemedText variant="secondary" style={styles.description}>{t('passkeys.description')}</ThemedText>

      {passkeys.length === 0 ? (
        <View style={[styles.empty, { backgroundColor: colors.surface }]}>
          <Icon name="key-outline" size={40} color={colors.textTertiary} />
          <ThemedText variant="secondary" color="tertiary">{t('passkeys.noPasskeys')}</ThemedText>
        </View>
      ) : (
        <Section separatorInset={52}>
          {passkeys.map((pk) => (
            <ListRow
              key={pk.id}
              leading={<Icon name="key-outline" size={20} color={colors.textSecondary} />}
              title={pk.name ?? 'Passkey'}
              subtitle={`${formatDate(pk.createdAt)}${pk.lastUsedAt ? ` · ${t('passkeys.lastUsed')}: ${formatDate(pk.lastUsedAt)}` : ''}`}
              trailing={
                <IconButton
                  icon="trash-outline"
                  accessibilityLabel={t('common.delete')}
                  onPress={() => handleDelete(pk)}
                />
              }
            />
          ))}
        </Section>
      )}

      <Button
        title={t('passkeys.addPasskey')}
        icon="add"
        loading={registerLoading}
        onPress={handleAdd}
        style={styles.add}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: spacing.md, paddingTop: spacing.md, paddingBottom: 112 },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  description: { marginHorizontal: spacing.md, marginBottom: spacing.md },
  empty: { alignItems: 'center', paddingVertical: spacing.xl, gap: spacing.sm, borderRadius: 14 },
  add: { marginTop: spacing.lg },
});
