import React, { useState, useRef } from 'react';
import { View, Pressable, StyleSheet, ScrollView } from 'react-native';
import { PullRefreshControl } from '../../../src/components/ui/PullRefreshControl';
import { FlashList, type FlashListRef } from '@shopify/flash-list';
import { useInfiniteQuery, useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { spvApi } from '../../../src/api/spv';
import { PAGINATION } from '../../../src/utils/constants';
import { useCompanyStore } from '../../../src/stores/companyStore';
import { EmptyState } from '../../../src/components/ui/EmptyState';
import { LoadingScreen } from '../../../src/components/ui/LoadingScreen';
import { showToast } from '../../../src/utils/feedback';
import { formatDate, formatDateTime, timeAgo } from '../../../src/utils/date';
import { Button, Chip, ThemedText } from '../../../src/components/ui';
import { Icon } from '../../../src/components/ui/Icon';
import { severityTone } from '../../../src/utils/statusTones';
import { toneColor, toneTextColor } from '../../../src/utils/detailStatus';
import { borderRadius, spacing } from '../../../src/theme';
import { useTheme } from '../../../src/hooks/useTheme';
import type { SpvDocument, SpvDocumentSeverity } from '../../../src/types';

type Filter = { kind: 'all' } | { kind: 'unread' } | { kind: 'category'; value: string };

export function severityLabel(severity: SpvDocumentSeverity, t: (key: string) => string): string {
  switch (severity) {
    case 'critical': return t('spv.severityCritical');
    case 'high': return t('spv.severityHigh');
    case 'normal': return t('spv.severityNormal');
    default: return t('spv.severityLow');
  }
}

export function summaryFor(doc: SpvDocument, language: string): string | null {
  return language.startsWith('ro') ? (doc.summary ?? doc.summaryEn) : (doc.summaryEn ?? doc.summary);
}

export function categoryIcon(category: string): keyof typeof Ionicons.glyphMap {
  switch (category) {
    case 'somatie': return 'alert-circle-outline';
    case 'decizie': return 'hammer-outline';
    case 'notificare': return 'notifications-outline';
    case 'adresa': return 'mail-open-outline';
    case 'analiza_risc': return 'warning-outline';
    case 'recipisa': return 'checkmark-done-outline';
    case 'declaratie': return 'document-text-outline';
    case 'certificat': return 'ribbon-outline';
    case 'raspuns': return 'chatbox-ellipses-outline';
    case 'plata': return 'cash-outline';
    case 'extras_cont': return 'list-outline';
    case 'ajutor_stat': return 'gift-outline';
    case 'facturi_arhiva': return 'archive-outline';
    default: return 'document-outline';
  }
}

export default function SpvDocumentsScreen() {
  const { colors, commonStyles } = useTheme();
  const { t } = useTranslation();
  const router = useRouter();
  const queryClient = useQueryClient();
  const selectedCompanyId = useCompanyStore((s) => s.selectedCompanyId);
  const [filter, setFilter] = useState<Filter>({ kind: 'all' });
  const listRef = useRef<FlashListRef<any>>(null);

  const { data: stats, refetch: refetchStats } = useQuery({
    queryKey: ['spvStats', selectedCompanyId],
    queryFn: () => spvApi.stats().then((r) => r.data),
    enabled: !!selectedCompanyId,
  });

  const filterKey = filter.kind === 'category' ? `category:${filter.value}` : filter.kind;
  const { data, isLoading, isFetchingNextPage, isRefetching, fetchNextPage, hasNextPage, refetch } = useInfiniteQuery({
    queryKey: ['spvDocuments', selectedCompanyId, filterKey],
    queryFn: ({ pageParam = 1 }) =>
      spvApi.list({
        page: pageParam,
        limit: PAGINATION.DEFAULT_LIMIT,
        ...(filter.kind === 'unread' ? { unread: 1 as const } : {}),
        ...(filter.kind === 'category' ? { category: filter.value } : {}),
      }).then((r) => r.data),
    getNextPageParam: (lastPage) => {
      const totalPages = Math.ceil(lastPage.total / lastPage.limit);
      return lastPage.page < totalPages ? lastPage.page + 1 : undefined;
    },
    initialPageParam: 1,
    enabled: !!selectedCompanyId,
  });

  const markAllRead = useMutation({
    mutationFn: () => spvApi.markAllRead(),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['spvDocuments'] });
      queryClient.invalidateQueries({ queryKey: ['spvStats'] });
      showToast.success(t('spv.markedAllRead'));
    },
    onError: () => showToast.error(t('error.generic')),
  });

  const documents = data?.pages.flatMap((p) => p.data) ?? [];
  const totalCount = data?.pages[0]?.total ?? 0;
  const categories = (stats?.categories ?? []).filter((c) => (stats?.byCategory?.[c.value] ?? 0) > 0);

  function onRefresh() {
    refetch();
    refetchStats();
  }

  if (isLoading) return <LoadingScreen />;

  return (
    <View style={commonStyles.screen}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.filterScroll} contentContainerStyle={styles.filterRow}>
        <Chip
          label={stats ? `${t('spv.filterAll')} (${stats.total})` : t('spv.filterAll')}
          selected={filter.kind === 'all'}
          onPress={() => setFilter({ kind: 'all' })}
        />
        <Chip
          label={stats && stats.unread > 0 ? `${t('spv.filterUnread')} (${stats.unread})` : t('spv.filterUnread')}
          selected={filter.kind === 'unread'}
          onPress={() => setFilter({ kind: 'unread' })}
        />
        {categories.map((c) => (
          <Chip
            key={c.value}
            label={`${c.label} (${stats?.byCategory?.[c.value] ?? 0})`}
            selected={filter.kind === 'category' && filter.value === c.value}
            onPress={() => setFilter({ kind: 'category', value: c.value })}
          />
        ))}
      </ScrollView>

      {stats && (
        <View style={styles.syncBar}>
          <Icon name="time-outline" size={13} color={colors.textTertiary} />
          <ThemedText variant="footnote" color="tertiary">
            {stats.lastSyncedAt ? t('spv.lastSynced', { date: formatDateTime(stats.lastSyncedAt) }) : t('spv.neverSynced')}
          </ThemedText>
        </View>
      )}

      {stats && stats.unread > 0 && (
        <View style={styles.unreadBar}>
          <ThemedText variant="footnote">{t('spv.unreadCount', { count: stats.unread })}</ThemedText>
          <Button
            title={t('spv.markAllRead')}
            variant="ghost"
            size="sm"
            onPress={() => markAllRead.mutate()}
            disabled={markAllRead.isPending}
          />
        </View>
      )}

      <FlashList
        ref={listRef}
        data={documents}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        ListEmptyComponent={
          <EmptyState
            icon="file-tray-outline"
            title={t('spv.noDocuments')}
            description={totalCount === 0 && filter.kind === 'all' ? t('spv.noDocumentsHint') : undefined}
          />
        }
        onEndReached={() => { if (hasNextPage && !isFetchingNextPage) fetchNextPage(); }}
        onEndReachedThreshold={0.5}
        refreshControl={<PullRefreshControl refreshing={isRefetching} onRefresh={onRefresh} />}
        renderItem={({ item, index }) => (
          <DocumentItem
            document={item}
            first={index === 0}
            last={index === documents.length - 1}
            onPress={() => router.push(`/(tabs)/spv/${item.id}`)}
          />
        )}
      />
    </View>
  );
}

function DocumentItem({ document, first, last, onPress }: { document: SpvDocument; first: boolean; last: boolean; onPress: () => void }) {
  const { colors } = useTheme();
  const { t, i18n } = useTranslation();
  // Natural persons are identified by CNP, companies by CIF. Read it here:
  // this component renders inside FlashList, outside the screen's scope.
  const idLabel = useCompanyStore((s) => (s.currentCompany()?.isIndividual ? 'CNP' : 'CIF'));
  const tone = severityTone(document.severity);
  const summary = summaryFor(document, i18n.language);
  const dateStr = document.anafCreatedAt ? formatDate(document.anafCreatedAt) : timeAgo(document.createdAt);
  const important = document.severity === 'critical' || document.severity === 'high';

  return (
    <View
      style={[
        styles.item,
        { backgroundColor: colors.surface },
        first && styles.itemFirst,
        last && styles.itemLast,
      ]}
    >
      {!first ? <View style={[styles.separator, { backgroundColor: colors.separator }]} /> : null}
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        style={({ pressed }) => [styles.itemBody, pressed && { backgroundColor: colors.surfaceVariant }]}
      >
        <View style={styles.itemTop}>
          <View style={[styles.iconWrap, { backgroundColor: colors.surfaceVariant }]}>
            <Icon name={categoryIcon(document.category)} size={18} color={toneColor(colors, tone)} />
          </View>
          <View style={styles.itemText}>
            <View style={styles.titleLine}>
              {!document.read ? <View style={[styles.unreadDot, { backgroundColor: colors.primary }]} /> : null}
              <ThemedText variant="rowTitle" numberOfLines={1} style={styles.titleText}>
                {document.messageType}
              </ThemedText>
            </View>
            <ThemedText variant="footnote" numberOfLines={1}>
              {document.categoryLabel} · {dateStr}
            </ThemedText>
          </View>
          {important ? (
            <ThemedText variant="footnote" color={toneTextColor(tone)} style={styles.severity}>
              {severityLabel(document.severity, t)}
            </ThemedText>
          ) : null}
        </View>

        {summary ? (
          <ThemedText variant="bodyMedium" numberOfLines={3} style={styles.summary}>
            {summary}
          </ThemedText>
        ) : document.details ? (
          <ThemedText variant="bodyMedium" color="secondary" numberOfLines={2} style={styles.summary}>
            {document.details}
          </ThemedText>
        ) : null}

        <View style={styles.meta}>
          {document.cif ? (
            <View style={styles.metaItem}>
              <Icon name="business-outline" size={12} color={colors.textTertiary} />
              <ThemedText variant="footnote" color="tertiary">{idLabel} {document.cif}</ThemedText>
            </View>
          ) : null}
          <View style={styles.metaItem}>
            <Icon
              name={document.hasPdf ? 'document-attach-outline' : document.purgedAt ? 'trash-outline' : 'time-outline'}
              size={12}
              color={colors.textTertiary}
            />
            <ThemedText variant="footnote" color="tertiary">
              {document.hasPdf ? 'PDF' : document.purgedAt ? t('spv.pdfPurged') : t('spv.pdfPending')}
            </ThemedText>
          </View>
        </View>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  filterScroll: { flexGrow: 0 },
  filterRow: { flexDirection: 'row', paddingHorizontal: spacing.md, paddingVertical: spacing.sm, gap: spacing.sm },
  syncBar: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, paddingHorizontal: spacing.md, paddingBottom: spacing.xs },
  unreadBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
  },
  list: { paddingHorizontal: spacing.md, paddingTop: spacing.sm, paddingBottom: spacing.xl },
  item: { overflow: 'hidden' },
  itemFirst: { borderTopLeftRadius: borderRadius.group, borderTopRightRadius: borderRadius.group },
  itemLast: { borderBottomLeftRadius: borderRadius.group, borderBottomRightRadius: borderRadius.group },
  separator: { height: StyleSheet.hairlineWidth, marginLeft: spacing.md },
  itemBody: { paddingHorizontal: spacing.md, paddingVertical: spacing.smd, gap: spacing.xs },
  itemTop: { flexDirection: 'row', alignItems: 'center', gap: spacing.smd },
  iconWrap: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  itemText: { flex: 1, minWidth: 0 },
  titleLine: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  titleText: { flexShrink: 1 },
  unreadDot: { width: 8, height: 8, borderRadius: 4 },
  severity: { marginLeft: spacing.xs },
  summary: { marginTop: spacing.xs },
  meta: { flexDirection: 'row', alignItems: 'center', gap: spacing.smd },
  metaItem: { flexDirection: 'row', alignItems: 'center', gap: 3 },
});
