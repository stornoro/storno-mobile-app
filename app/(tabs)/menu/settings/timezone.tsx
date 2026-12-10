import React, { useMemo, useState, useCallback } from 'react';
import { View, FlatList, StyleSheet, ActivityIndicator } from 'react-native';
import { useRouter, Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useAuthStore } from '../../../../src/stores/authStore';
import { authApi } from '../../../../src/api/auth';
import { showToast } from '../../../../src/utils/feedback';
import { spacing, borderRadius } from '../../../../src/theme';
import { ListRow } from '../../../../src/components/ui';
import { Icon } from '../../../../src/components/ui/Icon';
import { SearchInput } from '../../../../src/components/ui/SearchInput';
import { useTheme } from '../../../../src/hooks/useTheme';

const FALLBACK_ZONES = [
  'Europe/Bucharest',
  'Europe/London',
  'Europe/Berlin',
  'Europe/Paris',
  'Europe/Madrid',
  'Europe/Rome',
  'Europe/Athens',
  'Europe/Istanbul',
  'UTC',
  'America/New_York',
  'America/Los_Angeles',
];

function getAvailableZones(): string[] {
  try {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const fn = (Intl as any).supportedValuesOf as ((key: string) => string[]) | undefined;
    const list = typeof fn === 'function' ? fn('timeZone') : [];
    if (list?.length) return list;
  } catch {
    /* fall through */
  }
  return FALLBACK_ZONES;
}

export default function TimezonePickerScreen() {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const router = useRouter();

  const user = useAuthStore((s) => s.user);
  const [query, setQuery] = useState('');
  const [saving, setSaving] = useState<string | null>(null);

  const zones = useMemo(() => getAvailableZones(), []);
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return zones;
    return zones.filter((z) => z.toLowerCase().includes(q));
  }, [zones, query]);

  const handleSelect = useCallback(async (tz: string) => {
    if (saving) return;
    setSaving(tz);
    try {
      await authApi.updateProfile({ timezone: tz });
      const current = useAuthStore.getState().user;
      if (current) {
        useAuthStore.setState({ user: { ...current, timezone: tz } });
      }
      showToast.success(t('settings.profile.updateSuccess'));
      router.back();
    } catch {
      showToast.error(t('error.generic'));
    } finally {
      setSaving(null);
    }
  }, [saving, t, router]);

  return (
    <View style={[styles.screen, { backgroundColor: colors.groupedBackground }]}>
      <Stack.Screen options={{ title: t('settings.profile.timezone') }} />
      <View style={styles.searchWrap}>
        <SearchInput value={query} onChangeText={setQuery} placeholder={t('common.search')} />
      </View>
      <FlatList
        data={filtered}
        keyExtractor={(item) => item}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.list}
        renderItem={({ item, index }) => {
          const selected = item === user?.timezone;
          const first = index === 0;
          const last = index === filtered.length - 1;
          return (
            <View
              style={[
                { backgroundColor: colors.surface, borderTopColor: colors.separator },
                first && styles.first,
                last && styles.last,
                !first && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.separator },
              ]}
            >
              <ListRow
                title={item}
                disabled={saving !== null}
                onPress={() => handleSelect(item)}
                trailing={
                  saving === item ? (
                    <ActivityIndicator size="small" color={colors.primary} />
                  ) : selected ? (
                    <Icon name="checkmark" size={20} color={colors.primary} />
                  ) : undefined
                }
              />
            </View>
          );
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  searchWrap: { paddingVertical: spacing.xs },
  list: { paddingHorizontal: spacing.md, paddingBottom: 112 },
  first: { borderTopLeftRadius: borderRadius.group, borderTopRightRadius: borderRadius.group, overflow: 'hidden' },
  last: { borderBottomLeftRadius: borderRadius.group, borderBottomRightRadius: borderRadius.group, overflow: 'hidden' },
});
