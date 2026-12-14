import React, { useState } from 'react';
import { View, Pressable, ScrollView, StyleSheet } from 'react-native';
import { PullRefreshControl } from '../../../src/components/ui/PullRefreshControl';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { dosareApi } from '../../../src/api/dosare';
import { useCompanyStore } from '../../../src/stores/companyStore';
import { EmptyState } from '../../../src/components/ui/EmptyState';
import { LoadingScreen } from '../../../src/components/ui/LoadingScreen';
import { Icon } from '../../../src/components/ui/Icon';
import { KeyValueRow, ListRow, Section, SegmentedControl, ThemedText } from '../../../src/components/ui';
import { formatDate } from '../../../src/utils/date';
import { formatMoney } from '../../../src/utils/money';
import { deadlineDaysTone, dosarStatusTone, severityTone } from '../../../src/utils/statusTones';
import { toneColor, toneTextColor } from '../../../src/utils/detailStatus';
import { spacing } from '../../../src/theme';
import { useTheme } from '../../../src/hooks/useTheme';
import type { Dosar } from '../../../src/types';

/**
 * Dosare on the phone: what needs the user's attention first (rejected filings, deadlines, expiring
 * contracts, new answers), then the case files themselves. Filing happens on the web or through
 * MCP, where the certificate lives; here the owner sees where every contract and return stands.
 */
type Feed = 'todo' | 'inProgress' | 'answers';
type StatusFilter = 'all' | 'active' | 'attention' | 'closed';

const FEEDS: Feed[] = ['todo', 'inProgress', 'answers'];
const STATUS_FILTERS: StatusFilter[] = ['all', 'active', 'attention', 'closed'];

export default function DosareScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { colors, commonStyles } = useTheme();
  const selectedCompanyId = useCompanyStore((s) => s.selectedCompanyId);
  const [feed, setFeed] = useState<Feed>('todo');
  const [status, setStatus] = useState<StatusFilter>('all');

  const actions = useQuery({ queryKey: ['dosare-actions', selectedCompanyId], queryFn: () => dosareApi.actions().then((r) => r.data) });
  const list = useQuery({ queryKey: ['dosare', selectedCompanyId], queryFn: () => dosareApi.list().then((r) => r.data) });
  const stats = useQuery({ queryKey: ['dosare-stats', selectedCompanyId], queryFn: () => dosareApi.stats().then((r) => r.data) });

  if (list.isLoading && !list.data) return <LoadingScreen />;

  const items = actions.data?.[feed] ?? [];
  const dosare = (list.data?.data ?? []).filter((d) => status === 'all' || d.status === status);
  const counts = list.data?.counts ?? {};
  const refreshing = list.isRefetching || actions.isRefetching;
  const refresh = () => { list.refetch(); actions.refetch(); stats.refetch(); };
  const rent = Object.entries(stats.data?.monthlyRent ?? {});

  return (
    <ScrollView
      style={commonStyles.screen}
      contentContainerStyle={styles.content}
      refreshControl={<PullRefreshControl refreshing={refreshing} onRefresh={refresh} />}
    >
      {/* Portfolio */}
      {stats.data && stats.data.properties.length > 0 ? (
        <Section title={t('dosare.portfolio')}>
          <View style={styles.note}>
            <ThemedText variant="rowTitle">{t('dosare.activeContracts', { count: stats.data.activeContracts })}</ThemedText>
          </View>
          <KeyValueRow
            label={t('dosare.monthlyRent')}
            value={rent.length ? rent.map(([cur, v]) => formatMoney(v, cur)).join('\n') : '—'}
            tabular
          />
          {stats.data.expiringWithin60Days > 0 ? (
            <View style={styles.note}>
              <ThemedText variant="footnote" color="warning">{t('dosare.expiring', { count: stats.data.expiringWithin60Days })}</ThemedText>
            </View>
          ) : null}
        </Section>
      ) : null}

      {/* Actions feed */}
      <SegmentedControl
        value={feed}
        onChange={setFeed}
        style={styles.segment}
        options={FEEDS.map((k) => {
          const n = actions.data?.[k]?.length ?? 0;
          return { value: k, label: `${t(`dosare.feed.${k}`)}${n ? ` · ${n}` : ''}` };
        })}
      />
      <Section>
        {items.length === 0 ? (
          <View style={styles.note}>
            <ThemedText variant="secondary">{t(`dosare.feedEmpty.${feed}`)}</ThemedText>
          </View>
        ) : items.map((a) => (
          <ListRow
            key={a.kind + a.id}
            title={a.title}
            subtitle={[a.date ? formatDate(a.date) : null, a.subtitle, a.dosarTitle].filter(Boolean).join(' · ')}
            leading={<View style={[styles.dot, { backgroundColor: toneColor(colors, severityTone(a.severity)) }]} />}
            chevron={!!a.dosarId}
            onPress={a.dosarId ? () => router.push(`/(tabs)/dosare/${a.dosarId}` as any) : undefined}
          />
        ))}
      </Section>

      {/* Dosare */}
      <SegmentedControl
        value={status}
        onChange={setStatus}
        style={styles.segment}
        options={STATUS_FILTERS.map((k) => ({ value: k, label: k === 'all' ? t('common.all') : t(`dosare.statuses.${k}`) }))}
      />
      {dosare.length === 0 ? (
        <EmptyState icon="folder-open-outline" title={t('dosare.empty')} description={t('dosare.emptyHint')} />
      ) : (
        <Section>
          {dosare.map((d) => (
            <DosarRow key={d.id} dosar={d} counts={counts[d.id]} onPress={() => router.push(`/(tabs)/dosare/${d.id}` as any)} />
          ))}
        </Section>
      )}
    </ScrollView>
  );
}

function DosarRow({ dosar, counts, onPress }: { dosar: Dosar; counts?: { declarations: number; requests: number; documents: number }; onPress: () => void }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const days = dosar.daysToDeadline;

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [styles.dosarRow, pressed && { backgroundColor: colors.surfaceVariant }]}
    >
      <View style={styles.dosarText}>
        <View style={styles.typeLine}>
          <View style={[styles.dot, { backgroundColor: toneColor(colors, dosarStatusTone(dosar.status)) }]} />
          <ThemedText variant="footnote">{t(`dosare.types.${dosar.type}`)}</ThemedText>
        </View>
        <ThemedText variant="rowTitle" numberOfLines={2}>{dosar.title}</ThemedText>
        {dosar.subject?.chirias ? (
          <ThemedText variant="footnote" numberOfLines={1}>
            {dosar.subject.chirias}{dosar.subject.chirie ? ` · ${formatMoney(dosar.subject.chirie, dosar.subject.moneda || 'RON')}/${t('dosare.month')}` : ''}
          </ThemedText>
        ) : null}
        <ThemedText variant="footnote" color={toneTextColor(deadlineDaysTone(days))} numberOfLines={2}>
          {dosar.deadlineAt
            ? `${dosar.deadlineLabel ?? t('dosare.deadline')} · ${formatDate(dosar.deadlineAt)}${days !== null ? ` · ${days < 0 ? t('dosare.overdue', { days: -days }) : t('dosare.daysLeft', { days })}` : ''}`
            : t(`dosare.statuses.${dosar.status}`)}
        </ThemedText>
        {counts ? <ThemedText variant="footnote" numberOfLines={1}>{t('dosare.counts', { ...counts })}</ThemedText> : null}
        {dosar.nextStep ? <ThemedText variant="footnote" numberOfLines={2}>→ {dosar.nextStep}</ThemedText> : null}
      </View>
      <Icon name="chevron-forward" size={16} color={colors.textTertiary} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.md, paddingBottom: spacing.xl },
  segment: { marginTop: spacing.mdl, marginBottom: spacing.sm },
  note: { paddingHorizontal: spacing.md, paddingVertical: spacing.smd },
  dot: { width: 8, height: 8, borderRadius: 4 },
  dosarRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.smd, paddingHorizontal: spacing.md, paddingVertical: spacing.smd, minHeight: 60 },
  dosarText: { flex: 1, minWidth: 0, gap: 2 },
  typeLine: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
});
