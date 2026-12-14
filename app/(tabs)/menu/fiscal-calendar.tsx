import React, { useMemo } from 'react';
import { View, ScrollView, Pressable, StyleSheet } from 'react-native';
import { PullRefreshControl } from '../../../src/components/ui/PullRefreshControl';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { fiscalCalendarApi } from '../../../src/api/fiscalCalendar';
import { useCompanyStore } from '../../../src/stores/companyStore';
import { EmptyState } from '../../../src/components/ui/EmptyState';
import { ErrorScreen } from '../../../src/components/ui/ErrorScreen';
import { LoadingScreen } from '../../../src/components/ui/LoadingScreen';
import { ListRow, Section, ThemedText } from '../../../src/components/ui';
import { Icon } from '../../../src/components/ui/Icon';
import { fiscalDeadlineTone } from '../../../src/utils/statusTones';
import { toneColor, toneTextColor } from '../../../src/utils/detailStatus';
import { spacing } from '../../../src/theme';
import { useTheme } from '../../../src/hooks/useTheme';
import type { FiscalCalendarItem, FiscalCalendarPeriod } from '../../../src/types';
import { CalendarFeedShortcut } from '../../../src/components/shared/CalendarFeedShortcut';

const DAYS = 90;

/**
 * The company's filing deadlines for the next 90 days, grouped by month. The list is derived on the
 * server from the company profile (VAT payer, VAT / income tax period, employees) and from invoices.
 */
export default function FiscalCalendarScreen() {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const { colors, commonStyles } = useTheme();
  const selectedCompanyId = useCompanyStore((s) => s.selectedCompanyId);
  const locale = i18n.language?.startsWith('ro') ? 'ro-RO' : 'en-GB';

  const calendar = useQuery({
    queryKey: ['fiscal-calendar', selectedCompanyId, DAYS],
    queryFn: () => fiscalCalendarApi.upcoming({ days: DAYS }).then((r) => r.data),
    enabled: !!selectedCompanyId,
  });

  const groups = useMemo(() => {
    const byMonth = new Map<string, { label: string; items: FiscalCalendarItem[] }>();
    for (const item of calendar.data?.data ?? []) {
      const key = item.dueDate.slice(0, 7);
      if (!byMonth.has(key)) {
        const label = new Date(item.dueDate + 'T00:00:00').toLocaleDateString(locale, { month: 'long', year: 'numeric' });
        byMonth.set(key, { label: label.charAt(0).toUpperCase() + label.slice(1), items: [] });
      }
      byMonth.get(key)!.items.push(item);
    }
    return Array.from(byMonth.entries()).sort(([a], [b]) => a.localeCompare(b)).map(([key, g]) => ({ key, ...g }));
  }, [calendar.data, locale]);

  if (calendar.isLoading && !calendar.data) return <LoadingScreen />;
  if (calendar.isError || !calendar.data) return <ErrorScreen onRetry={calendar.refetch} />;

  const counts = calendar.data.counts;

  return (
    <ScrollView
      style={commonStyles.screen}
      contentContainerStyle={styles.content}
      refreshControl={<PullRefreshControl refreshing={calendar.isRefetching} onRefresh={() => calendar.refetch()} />}
    >
      <View style={styles.intro}>
        <ThemedText variant="secondary">{t('fiscalCalendar.subtitle')}</ThemedText>
        <View style={styles.counts}>
          <ThemedText variant="rowTitle" color="error">{t('fiscalCalendar.counts.overdue', { count: counts.overdue })}</ThemedText>
          <ThemedText variant="rowTitle" color="warning">{t('fiscalCalendar.counts.due', { count: counts.due })}</ThemedText>
          <ThemedText variant="rowTitle" color="success">{t('fiscalCalendar.counts.filed', { count: counts.filed })}</ThemedText>
        </View>
      </View>
      <Section style={styles.inset}>
        <ListRow
          title={t('fiscalCalendar.settingsHint')}
          titleLines={3}
          leading={<Icon name="settings-outline" size={20} color={colors.primaryText} />}
          chevron
          onPress={() => router.push(`/(tabs)/menu/companies/${selectedCompanyId}` as any)}
        />
      </Section>
      <CalendarFeedShortcut />

      {groups.length === 0 ? (
        <EmptyState icon="calendar-outline" title={t('fiscalCalendar.empty')} description={t('fiscalCalendar.emptyHint', { days: DAYS })} />
      ) : groups.map((group) => (
        <Section key={group.key} title={group.label} style={styles.inset} separatorInset={72}>
          {group.items.map((item) => (
            <DeadlineRow key={`${item.code}-${item.dueDate}`} item={item} locale={locale} />
          ))}
        </Section>
      ))}
    </ScrollView>
  );
}

export function formatFiscalPeriod(period: FiscalCalendarPeriod, locale: string, t: (k: string, o?: Record<string, unknown>) => string): string {
  if (period.quarter) return t('fiscalCalendar.quarter', { quarter: period.quarter, year: period.year });
  if (period.month) {
    const label = new Date(period.year, period.month - 1, 1).toLocaleDateString(locale, { month: 'long', year: 'numeric' });
    return label.charAt(0).toUpperCase() + label.slice(1);
  }
  return t('fiscalCalendar.year', { year: period.year });
}

function DeadlineRow({ item, locale }: { item: FiscalCalendarItem; locale: string }) {
  const { t } = useTranslation();
  const router = useRouter();
  const { colors } = useTheme();
  const tone = fiscalDeadlineTone(item.status, item.daysLeft);

  const daysText = item.status === 'filed' ? null
    : item.daysLeft < 0 ? t('fiscalCalendar.daysOverdue', { count: -item.daysLeft })
    : item.daysLeft === 0 ? t('fiscalCalendar.today')
    : item.daysLeft === 1 ? t('fiscalCalendar.tomorrow')
    : t('fiscalCalendar.daysLeft', { count: item.daysLeft });
  const reasonKey = `fiscalCalendar.reasons.${item.appliesBecause}`;
  const reason = t(reasonKey) === reasonKey ? item.appliesBecause : t(reasonKey);
  const canOpen = item.declarationType !== null || !!item.dosarId;

  return (
    <Pressable
      style={({ pressed }) => [styles.row, pressed && canOpen ? { backgroundColor: colors.surfaceVariant } : null]}
      disabled={!canOpen}
      onPress={() => item.dosarId
        ? router.push(`/(tabs)/dosare/${item.dosarId}` as any)
        : router.push({ pathname: '/(tabs)/menu/declarations', params: { type: item.declarationType, year: String(item.period.year) } } as any)}
    >
      <View style={styles.dateCol}>
        <ThemedText variant="sectionTitle" tabular style={{ color: toneColor(colors, tone) }}>{item.dueDate.slice(8, 10)}</ThemedText>
        <ThemedText variant="footnote" color="tertiary" numberOfLines={1}>
          {new Date(item.dueDate + 'T00:00:00').toLocaleDateString(locale, { month: 'short' })}
        </ThemedText>
      </View>
      <View style={styles.rowText}>
        <View style={styles.titleRow}>
          <ThemedText variant="rowTitle">{item.code}</ThemedText>
          <ThemedText variant="footnote" color={toneTextColor(tone)}>{t(`fiscalCalendar.status.${item.status}`)}</ThemedText>
        </View>
        <ThemedText variant="bodyMedium" numberOfLines={2}>{item.label}</ThemedText>
        <ThemedText variant="footnote" numberOfLines={2}>
          {t('fiscalCalendar.period')}: {formatFiscalPeriod(item.period, locale, t)}{daysText ? ` · ${daysText}` : ''}
        </ThemedText>
        <ThemedText variant="footnote" color="tertiary" numberOfLines={2}>
          {t('fiscalCalendar.because', { reason })}{!canOpen ? ` · ${t('fiscalCalendar.notInStorno')}` : ''}
        </ThemedText>
      </View>
      {canOpen ? <Icon name="chevron-forward" size={16} color={colors.textTertiary} /> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  content: { paddingTop: spacing.md, paddingBottom: spacing.xl },
  inset: { marginHorizontal: spacing.md, marginBottom: spacing.sm },
  intro: { marginHorizontal: spacing.md, marginBottom: spacing.md, gap: spacing.sm },
  counts: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.smd, paddingHorizontal: spacing.md, paddingVertical: spacing.smd, minHeight: 60 },
  rowText: { flex: 1, minWidth: 0, gap: 1 },
  dateCol: { width: 48, alignItems: 'center' },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
});
