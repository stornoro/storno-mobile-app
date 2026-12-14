import React, { useState } from 'react';
import { View, Pressable, StyleSheet, ScrollView } from 'react-native';
import { PullRefreshControl } from '../../../../src/components/ui/PullRefreshControl';
import { FlashList } from '@shopify/flash-list';
import { useInfiniteQuery } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { declarationApi } from '../../../../src/api/declarations';
import { useCompanyStore } from '../../../../src/stores/companyStore';
import { EmptyState } from '../../../../src/components/ui/EmptyState';
import { ErrorScreen } from '../../../../src/components/ui/ErrorScreen';
import { LoadingScreen } from '../../../../src/components/ui/LoadingScreen';
import { PAGINATION } from '../../../../src/utils/constants';
import { formatDate } from '../../../../src/utils/date';
import { Chip, ThemedText } from '../../../../src/components/ui';
import { Icon } from '../../../../src/components/ui/Icon';
import { declarationTone } from '../../../../src/utils/statusTones';
import { toneTextColor } from '../../../../src/utils/detailStatus';
import { spacing, borderRadius } from '../../../../src/theme';
import { useTheme } from '../../../../src/hooks/useTheme';
import type { TaxDeclaration } from '../../../../src/types';

const STATUSES = ['draft', 'validated', 'queued', 'submitted', 'processing', 'accepted', 'rejected', 'error'] as const;
type StatusFilter = (typeof STATUSES)[number] | 'all';

/** "Martie 2026", "T1 2026" or "anul 2025", from the declaration's period type. */
export function declarationPeriodLabel(d: Pick<TaxDeclaration, 'year' | 'month' | 'periodType'>, locale: string, t: (k: string, o?: Record<string, unknown>) => string): string {
  if (d.periodType === 'annual') return t('declarations.yearOnly', { year: d.year });
  if (d.periodType === 'quarterly') return t('declarations.quarter', { quarter: Math.max(1, Math.ceil(d.month / 3)), year: d.year });
  if (d.month >= 1 && d.month <= 12) {
    const label = new Date(d.year, d.month - 1, 1).toLocaleDateString(locale, { month: 'long', year: 'numeric' });
    return label.charAt(0).toUpperCase() + label.slice(1);
  }
  return `${d.year}-${String(d.month).padStart(2, '0')}`;
}

export function declarationStatusLabel(status: string, t: (k: string) => string): string {
  const key = `declarations.statuses.${status}`;
  return t(key) === key ? status : t(key);
}

/**
 * Read-only list of the company's tax returns. Creating, validating and filing happen in the web
 * app (where the certificate lives); the phone shows where each return stands.
 */
export default function DeclarationsScreen() {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const { colors, commonStyles } = useTheme();
  const selectedCompanyId = useCompanyStore((s) => s.selectedCompanyId);
  const params = useLocalSearchParams<{ type?: string; year?: string }>();
  const [status, setStatus] = useState<StatusFilter>('all');
  const [typeFilter, setTypeFilter] = useState<string | null>(params.type ? String(params.type).toLowerCase() : null);
  const locale = i18n.language?.startsWith('ro') ? 'ro-RO' : 'en-GB';

  const query = useInfiniteQuery({
    queryKey: ['declarations', selectedCompanyId, status, typeFilter, params.year ?? null],
    queryFn: ({ pageParam = 1 }) => declarationApi.list({
      page: pageParam,
      limit: PAGINATION.DEFAULT_LIMIT,
      status: status === 'all' ? undefined : status,
      type: typeFilter ?? undefined,
      year: typeFilter && params.year ? Number(params.year) : undefined,
    }).then((r) => r.data),
    getNextPageParam: (last) => (last.page * last.limit < last.total ? last.page + 1 : undefined),
    initialPageParam: 1,
    enabled: !!selectedCompanyId,
  });

  if (query.isLoading && !query.data) return <LoadingScreen />;
  if (query.isError || !query.data) return <ErrorScreen onRetry={query.refetch} />;

  const items = query.data.pages.flatMap((p) => p.items);

  const header = (
    <View>
      <View style={styles.note}>
        <Icon name="information-circle-outline" size={15} color={colors.textSecondary} />
        <ThemedText variant="footnote" style={styles.noteText}>{t('declarations.readOnlyNote')}</ThemedText>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipsRow}>
        {typeFilter ? (
          <Chip
            label={`${typeFilter.toUpperCase()}${params.year ? ` ${params.year}` : ''}  ×`}
            selected
            onPress={() => setTypeFilter(null)}
          />
        ) : null}
        {(['all', ...STATUSES] as StatusFilter[]).map((k) => (
          <Chip
            key={k}
            label={k === 'all' ? t('common.all') : t(`declarations.statuses.${k}`)}
            selected={status === k}
            onPress={() => setStatus(k)}
          />
        ))}
      </ScrollView>
    </View>
  );

  return (
    <View style={commonStyles.screen}>
      <FlashList
        data={items}
        keyExtractor={(d) => d.id}
        ListHeaderComponent={header}
        contentContainerStyle={styles.list}
        renderItem={({ item: d, index }) => {
          const tone = declarationTone(d.status);
          const first = index === 0;
          const last = index === items.length - 1;
          return (
            <View style={[styles.item, { backgroundColor: colors.surface }, first && styles.itemFirst, last && styles.itemLast]}>
              {!first ? <View style={[styles.separator, { backgroundColor: colors.separator }]} /> : null}
              <Pressable
                onPress={() => router.push(`/(tabs)/menu/declarations/${d.id}` as any)}
                accessibilityRole="button"
                style={({ pressed }) => [styles.itemBody, pressed && { backgroundColor: colors.surfaceVariant }]}
              >
                <View style={styles.itemText}>
                  <ThemedText variant="rowTitle">{d.type.toUpperCase()}</ThemedText>
                  <ThemedText variant="footnote" numberOfLines={1}>
                    {declarationPeriodLabel(d, locale, t)} · {t(`declarations.periodTypes.${d.periodType}`, { defaultValue: d.periodType })}
                  </ThemedText>
                </View>
                <View style={styles.itemRight}>
                  <ThemedText variant="rowTitle" color={toneTextColor(tone)}>{declarationStatusLabel(d.status, t)}</ThemedText>
                  <ThemedText variant="footnote" numberOfLines={1}>
                    {d.acceptedAt ? `${t('declarations.acceptedAt')} ${formatDate(d.acceptedAt)}`
                      : d.submittedAt ? `${t('declarations.submittedAt')} ${formatDate(d.submittedAt)}`
                      : d.createdAt ? formatDate(d.createdAt) : ''}
                  </ThemedText>
                </View>
              </Pressable>
            </View>
          );
        }}
        ListEmptyComponent={<EmptyState icon="document-attach-outline" title={t('declarations.empty')} description={t('declarations.emptyHint')} />}
        ListFooterComponent={query.isFetchingNextPage ? <ThemedText variant="footnote" style={styles.loading}>{t('common.loading')}</ThemedText> : null}
        onEndReached={() => { if (query.hasNextPage && !query.isFetchingNextPage) query.fetchNextPage(); }}
        onEndReachedThreshold={0.5}
        refreshControl={<PullRefreshControl refreshing={query.isRefetching && !query.isFetchingNextPage} onRefresh={() => query.refetch()} />}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  list: { paddingHorizontal: spacing.md, paddingBottom: spacing.xl },
  note: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingTop: spacing.md, paddingHorizontal: spacing.xs },
  noteText: { flex: 1 },
  chipsRow: { flexDirection: 'row', gap: spacing.sm, paddingVertical: spacing.smd },
  item: { overflow: 'hidden' },
  itemFirst: { borderTopLeftRadius: borderRadius.group, borderTopRightRadius: borderRadius.group },
  itemLast: { borderBottomLeftRadius: borderRadius.group, borderBottomRightRadius: borderRadius.group },
  separator: { height: StyleSheet.hairlineWidth, marginLeft: spacing.md },
  itemBody: { flexDirection: 'row', alignItems: 'center', gap: spacing.smd, paddingHorizontal: spacing.md, paddingVertical: spacing.smd, minHeight: 60 },
  itemText: { flex: 1, minWidth: 0 },
  itemRight: { alignItems: 'flex-end', maxWidth: '50%' },
  loading: { textAlign: 'center', padding: spacing.md },
});
