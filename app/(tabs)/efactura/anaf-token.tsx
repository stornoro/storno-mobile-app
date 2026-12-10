import React, {useState, useEffect, useMemo } from 'react';
import {
  View,
  ScrollView,
  Pressable,
  StyleSheet,
  ActivityIndicator,
  Share,
} from 'react-native';
import { showToast, confirm } from '../../../src/utils/feedback';
import * as Clipboard from 'expo-clipboard';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Ionicons } from '@expo/vector-icons';
import { telemetry } from '../../../src/utils/telemetry';
import { EFACTURA_EVENTS } from '../../../src/constants/telemetryEvents';
import { anafApi } from '../../../src/api/anaf';
import { useCompanyStore } from '../../../src/stores/companyStore';
import { useAuthStore } from '../../../src/stores/authStore';
import { useCentrifugo } from '../../../src/hooks/useCentrifugo';
import { getServerHost } from '../../../src/utils/constants';
import { spacing, borderRadius, type ThemeColors } from '../../../src/theme';
import { useTheme } from '../../../src/hooks/useTheme';
import { Button, IconButton, KeyValueRow, Section, TextField, ThemedText } from '../../../src/components/ui';
import { usePermissions } from '../../../src/hooks/usePermissions';
import { P } from '../../../src/utils/permissions';
import type { AnafToken } from '../../../src/types';

export default function AnafTokenScreen() {
  const { colors, commonStyles } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { t } = useTranslation();
  const { can } = usePermissions();
  const queryClient = useQueryClient();
  const selectedCompanyId = useCompanyStore((s) => s.selectedCompanyId);
  const userId = useAuthStore((s) => s.user?.id);
  const { subscribe, unsubscribe } = useCentrifugo();

  const [accessToken, setAccessToken] = useState('');
  const [label, setLabel] = useState('');

  // Link flow state
  const [linkToken, setLinkToken] = useState<string | null>(null);
  const [linkUrl, setLinkUrl] = useState<string | null>(null);

  const { data: tokens } = useQuery({
    queryKey: ['anafTokens'],
    queryFn: () => anafApi.listTokens().then((r) => r.data.data),
  });

  const { data: statusData } = useQuery({
    queryKey: ['anafStatus', selectedCompanyId],
    queryFn: () => anafApi.status().then((r) => r.data),
    enabled: !!selectedCompanyId,
  });

  const saveMutation = useMutation({
    mutationFn: () => anafApi.saveToken({
      token: accessToken.trim(),
      label: label.trim() || undefined,
      companyId: selectedCompanyId || undefined,
    }),
    onSuccess: () => {
      telemetry.track(EFACTURA_EVENTS.TOKEN_CONNECTED);
      showToast.success(t('efactura.tokenStatus'), t('anaf.tokenSaved'));
      setAccessToken('');
      setLabel('');
      queryClient.invalidateQueries({ queryKey: ['anafTokens'] });
      queryClient.invalidateQueries({ queryKey: ['anafStatus'] });
    },
    onError: () => showToast.error(t('efactura.tokenStatus'), t('anaf.tokenSaveError')),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => anafApi.deleteToken(id),
    onSuccess: () => {
      showToast.success(t('efactura.tokenStatus'), t('anaf.tokenDeleted'));
      queryClient.invalidateQueries({ queryKey: ['anafTokens'] });
      queryClient.invalidateQueries({ queryKey: ['anafStatus'] });
    },
    onError: () => showToast.error(t('efactura.tokenStatus'), t('anaf.tokenDeleteError')),
  });

  const linkMutation = useMutation({
    mutationFn: () => anafApi.createLink(),
    onSuccess: (response) => {
      const { linkToken: lt } = response.data;
      setLinkToken(lt);
      setLinkUrl(`${getServerHost()}/anaf/link/${lt}`);
    },
    onError: () => showToast.error(t('efactura.tokenStatus'), t('error.generic')),
  });

  // Listen for link completion via WebSocket
  useEffect(() => {
    if (!linkToken || !userId) return;

    const channel = `user:${userId}`;

    subscribe(channel, (data: any) => {
      if (data.type === 'anaf.link_completed' && data.linkToken === linkToken) {
        setLinkToken(null);
        setLinkUrl(null);
        showToast.success(t('efactura.tokenStatus'), t('anaf.linkCompleted'));
        queryClient.invalidateQueries({ queryKey: ['anafTokens'] });
        queryClient.invalidateQueries({ queryKey: ['anafStatus'] });
      }
    });

    return () => unsubscribe(channel);
  }, [linkToken, userId]);

  const handleDelete = async (token: AnafToken) => {
    const tokenLabel = token.label || t('anaf.tokenLabel');
    if (await confirm({
      title: t('common.delete'),
      message: `${t('anaf.confirmDeleteToken')} "${tokenLabel}"?`,
      confirmLabel: t('common.delete'),
      destructive: true,
    })) {
      deleteMutation.mutate(token.id);
    }
  };

  const copyLinkUrl = async () => {
    if (linkUrl) {
      await Share.share({ message: linkUrl });
    }
  };

  const canManage = can(P.SETTINGS_MANAGE);

  return (
    <ScrollView style={commonStyles.screen} contentContainerStyle={styles.content}>
      {statusData && (
        <Section title="STATUS" style={styles.section}>
          <KeyValueRow
            label={t('efactura.tokenStatus')}
            value={statusData.connected ? t('efactura.tokenValid') : t('efactura.tokenMissing')}
            valueColor={statusData.connected ? 'success' : 'error'}
          />
          <KeyValueRow
            label={t('anaf.tokenLabel')}
            value={t('anaf.tokenCount', { count: statusData.tokenCount ?? 0 })}
            tabular
          />
        </Section>
      )}

      <Section title="Token-urile mele" style={styles.section}>
        {tokens && tokens.length > 0 ? (
          tokens.map((token) => (
            <TokenRow
              key={token.id}
              token={token}
              onDelete={canManage ? handleDelete : undefined}
            />
          ))
        ) : (
          <View style={styles.emptyToken}>
            <Ionicons name="key-outline" size={32} color={colors.textTertiary} />
            <ThemedText variant="secondary">Niciun token ANAF adăugat.</ThemedText>
          </View>
        )}
      </Section>

      {canManage && (
        <View style={styles.section}>
          <Section title="Adaugă token" footer={t('anaf.accountantDescription')}>
            <View style={styles.formBlock}>
              <TextField
                label={t('anaf.labelField')}
                value={label}
                onChangeText={setLabel}
                placeholder={t('anaf.labelPlaceholder')}
              />
              <TextField
                label={t('anaf.tokenLabel')}
                value={accessToken}
                onChangeText={setAccessToken}
                placeholder={t('anaf.tokenPlaceholder')}
                multiline
                numberOfLines={3}
                autoCapitalize="none"
                autoCorrect={false}
              />
              <Button
                title={t('common.paste')}
                variant="ghost"
                size="sm"
                icon="clipboard-outline"
                style={styles.pasteButton}
                onPress={async () => {
                  const text = await Clipboard.getStringAsync();
                  if (text) setAccessToken(text.trim());
                }}
              />
              <Button
                title={saveMutation.isPending ? t('common.loading') : t('anaf.saveToken')}
                onPress={() => saveMutation.mutate()}
                disabled={!accessToken.trim() || saveMutation.isPending}
                loading={saveMutation.isPending}
              />
            </View>
          </Section>
        </View>
      )}

      {canManage && (
        <View style={styles.section}>
          <Section title="Conectare prin link" footer={t('anaf.linkDescription')}>
            <View style={styles.formBlock}>
              <ThemedText variant="rowTitle">{t('anaf.linkTitle')}</ThemedText>
              {linkUrl ? (
                <>
                  <ThemedText variant="footnote">{t('anaf.linkReady')}</ThemedText>
                  <Pressable
                    onPress={copyLinkUrl}
                    accessibilityRole="button"
                    accessibilityLabel={t('anaf.linkReady')}
                    style={({ pressed }) => [styles.linkBox, pressed && { opacity: 0.7 }]}
                  >
                    <ThemedText variant="footnote" color="primary" style={styles.linkText} numberOfLines={2}>{linkUrl}</ThemedText>
                    <Ionicons name="copy-outline" size={18} color={colors.primaryText} />
                  </Pressable>
                  <View style={styles.waitingRow}>
                    <ActivityIndicator size="small" color={colors.primary} />
                    <ThemedText variant="footnote">{t('anaf.linkWaiting')}</ThemedText>
                  </View>
                  <Button
                    title={t('common.cancel')}
                    variant="ghost"
                    onPress={() => {
                      setLinkToken(null);
                      setLinkUrl(null);
                    }}
                  />
                </>
              ) : (
                <Button
                  title={linkMutation.isPending ? t('common.loading') : t('anaf.generateLink')}
                  icon="link-outline"
                  onPress={() => linkMutation.mutate()}
                  disabled={linkMutation.isPending}
                  loading={linkMutation.isPending}
                />
              )}
            </View>
          </Section>
        </View>
      )}
    </ScrollView>
  );
}

// ─── Token row with life bar ────────────────────────────────────────────────

function TokenRow({ token, onDelete }: { token: AnafToken; onDelete?: (t: AnafToken) => void }) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { t } = useTranslation();

  // Calculate life percentage
  let lifePercent = 0;
  let daysRemaining = 0;
  if (token.expiresAt && token.createdAt) {
    const now = Date.now();
    const expires = new Date(token.expiresAt).getTime();
    const created = new Date(token.createdAt).getTime();
    const totalLife = expires - created;
    const remaining = expires - now;
    daysRemaining = Math.max(0, Math.ceil(remaining / 86400000));
    lifePercent = totalLife > 0 ? Math.max(0, Math.min(100, (remaining / totalLife) * 100)) : 0;
  } else if (token.expiresAt) {
    const now = Date.now();
    const expires = new Date(token.expiresAt).getTime();
    daysRemaining = Math.max(0, Math.ceil((expires - now) / 86400000));
    lifePercent = token.isExpired ? 0 : 50; // fallback if no createdAt
  }

  const lifeColor = lifePercent > 30 ? colors.success : lifePercent > 10 ? colors.warning : colors.error;

  return (
    <View style={styles.tokenRow}>
      <View style={styles.tokenTop}>
        <View style={styles.tokenText}>
          <ThemedText variant="rowTitle" numberOfLines={1}>{token.label || t('anaf.untitledToken')}</ThemedText>
          <ThemedText variant="footnote">
            {t('anaf.tokenExpiry')}: {token.expiresAt ? new Date(token.expiresAt).toLocaleDateString('ro-RO') : '-'}
          </ThemedText>
          {token.validatedCifs.length > 0 && (
            <ThemedText variant="footnote" color="tertiary">
              CIF-uri: {token.validatedCifs.join(', ')}
            </ThemedText>
          )}
        </View>
        <ThemedText variant="footnote" color={token.isExpired ? 'error' : 'success'}>
          {token.isExpired ? 'Expirat' : t('anaf.daysRemaining', { count: daysRemaining })}
        </ThemedText>
        {onDelete && (
          <IconButton
            icon="trash-outline"
            size={36}
            accessibilityLabel={t('common.delete')}
            onPress={() => onDelete(token)}
          />
        )}
      </View>

      <View style={styles.lifeBarContainer}>
        <View style={[styles.lifeBarFill, { width: `${lifePercent}%`, backgroundColor: lifeColor }]} />
      </View>
    </View>
  );
}

// ─── Styles ─────────────────────────────────────────────────────────────────

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    content: { paddingTop: spacing.sm, paddingBottom: spacing.xl },
    section: { marginHorizontal: spacing.md },
    tokenRow: { paddingHorizontal: spacing.md, paddingVertical: spacing.smd, gap: spacing.sm },
    tokenTop: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
    tokenText: { flex: 1, minWidth: 0 },
    lifeBarContainer: {
      height: 4,
      backgroundColor: colors.borderLight,
      borderRadius: 2,
      overflow: 'hidden',
    },
    lifeBarFill: { height: 4, borderRadius: 2 },
    emptyToken: { alignItems: 'center', paddingVertical: spacing.lg, gap: spacing.sm },
    formBlock: { padding: spacing.md, gap: spacing.smd },
    pasteButton: { alignSelf: 'flex-end' },
    linkBox: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.surfaceVariant,
      borderRadius: borderRadius.md,
      padding: spacing.md,
      gap: spacing.sm,
    },
    linkText: { flex: 1, fontFamily: 'monospace' },
    waitingRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  });
}
