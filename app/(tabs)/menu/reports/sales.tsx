import React, { useState, useMemo } from 'react';
import { View, ScrollView, StyleSheet } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { reportApi } from '../../../../src/api/reports';
import { useCompanyStore } from '../../../../src/stores/companyStore';
import { LoadingScreen } from '../../../../src/components/ui/LoadingScreen';
import { EmptyState } from '../../../../src/components/ui/EmptyState';
import { Chip, KeyValueRow, Section, TextField, ThemedText, type TextColor } from '../../../../src/components/ui';
import { formatMoney, formatQuantity } from '../../../../src/utils/money';
import { formatDate as formatDisplayDate, formatMonth } from '../../../../src/utils/date';
import { spacing, borderRadius } from '../../../../src/theme';
import { useTheme } from '../../../../src/hooks/useTheme';
import type { SalesAnalysisReport, SalesRecentInvoice, TopClientItem, TopProductItem } from '../../../../src/types';

const TAB_BAR_INSET = 112;

// ── Period helpers ────────────────────────────────────────────────────

type PeriodPreset = 'ytd' | 'last30' | 'lastYear' | 'custom';

function formatDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function computeDates(preset: PeriodPreset, customFrom: string, customTo: string): { dateFrom: string; dateTo: string } {
  const now = new Date();
  if (preset === 'ytd') {
    return {
      dateFrom: `${now.getFullYear()}-01-01`,
      dateTo: formatDate(now),
    };
  }
  if (preset === 'last30') {
    const from = new Date(now);
    from.setDate(from.getDate() - 30);
    return { dateFrom: formatDate(from), dateTo: formatDate(now) };
  }
  if (preset === 'lastYear') {
    const y = now.getFullYear() - 1;
    return { dateFrom: `${y}-01-01`, dateTo: `${y}-12-31` };
  }
  // custom
  return { dateFrom: customFrom, dateTo: customTo };
}

function statusTone(status: string): TextColor {
  switch (status) {
    case 'paid': return 'success';
    case 'partial': return 'warning';
    case 'overdue': return 'error';
    default: return 'secondary';
  }
}

function HorizontalBar({ value, max, color }: { value: number; max: number; color: string }) {
  const { colors } = useTheme();
  const pct = max > 0 ? (value / max) * 100 : 0;
  return (
    <View style={[styles.barTrack, { backgroundColor: colors.surfaceVariant }]}>
      <View style={[styles.barFill, { width: `${pct}%` as any, backgroundColor: color }]} />
    </View>
  );
}

// ── Main screen ───────────────────────────────────────────────────────

export default function SalesAnalysisScreen() {
  const { colors, commonStyles } = useTheme();
  const { t } = useTranslation();
  const selectedCompanyId = useCompanyStore((s) => s.selectedCompanyId);

  const now = new Date();
  const [preset, setPreset] = useState<PeriodPreset>('ytd');
  const [customFrom, setCustomFrom] = useState(`${now.getFullYear()}-01-01`);
  const [customTo, setCustomTo] = useState(formatDate(now));

  const { dateFrom, dateTo } = useMemo(
    () => computeDates(preset, customFrom, customTo),
    [preset, customFrom, customTo],
  );

  const { data: report, isLoading } = useQuery<SalesAnalysisReport>({
    queryKey: ['salesAnalysis', selectedCompanyId, dateFrom, dateTo],
    queryFn: () => reportApi.salesAnalysis(dateFrom, dateTo).then((r) => r.data),
    enabled: !!selectedCompanyId && !!dateFrom && !!dateTo,
  });

  const presets: { key: PeriodPreset; label: string }[] = [
    { key: 'ytd', label: t('reports.salesAnalysis.periodYtd') },
    { key: 'last30', label: t('reports.salesAnalysis.periodLast30') },
    { key: 'lastYear', label: t('reports.salesAnalysis.periodLastYear') },
    { key: 'custom', label: t('reports.salesAnalysis.periodCustom') },
  ];

  function yoyBadge(report: SalesAnalysisReport): string {
    const curr = parseFloat(report.kpiSummary.annualTotal.amount);
    const prev = parseFloat(report.kpiSummary.annualTotal.prevAmount);
    if (prev === 0) return '';
    const pct = ((curr - prev) / prev) * 100;
    const sign = pct >= 0 ? '+' : '';
    return `${sign}${pct.toFixed(1)}% ${t('reports.salesAnalysis.yoyChange')}`;
  }

  function renderMonthlyRevenue(report: SalesAnalysisReport) {
    const items = report.monthlyRevenue;
    if (!items.length) return null;
    const maxVal = Math.max(...items.map((i) => Math.max(parseFloat(i.invoiced), parseFloat(i.collected))));
    return (
      <View>
        <ThemedText variant="groupLabel" style={styles.groupTitle}>{t('reports.salesAnalysis.monthlyRevenue')}</ThemedText>
        <View style={[styles.chartCard, { backgroundColor: colors.surface }]}>
          {items.map((item) => (
            <View key={item.month} style={styles.monthBlock}>
              <ThemedText variant="rowTitle" numberOfLines={1}>{formatMonth(item.month)}</ThemedText>
              {([
                { key: 'invoiced', label: t('reports.salesAnalysis.invoiced'), value: parseFloat(item.invoiced), color: colors.primary },
                { key: 'collected', label: t('reports.salesAnalysis.collected'), value: parseFloat(item.collected), color: colors.success },
              ]).map((series) => (
                <View key={series.key} style={styles.seriesBlock}>
                  <View style={styles.seriesHead}>
                    <ThemedText variant="footnote" numberOfLines={1} style={styles.flex}>{series.label}</ThemedText>
                    <ThemedText variant="footnote" tabular numberOfLines={1} style={styles.barValue}>{formatMoney(series.value)}</ThemedText>
                  </View>
                  <HorizontalBar value={series.value} max={maxVal} color={series.color} />
                </View>
              ))}
            </View>
          ))}
        </View>
      </View>
    );
  }

  function renderRecentInvoices(invoices: SalesRecentInvoice[]) {
    if (!invoices.length) return null;
    return (
      <Section title={t('reports.salesAnalysis.recentInvoices')}>
        {invoices.map((inv) => (
          <View key={inv.id} style={styles.row}>
            <View style={styles.rowText}>
              <ThemedText variant="rowTitle" numberOfLines={1}>{inv.clientName ?? '—'}</ThemedText>
              <ThemedText variant="footnote" numberOfLines={1}>{inv.number} · {formatDisplayDate(inv.issueDate)}</ThemedText>
            </View>
            <View style={styles.rowRight}>
              <ThemedText variant="rowTitle" tabular>{formatMoney(inv.total, inv.currency)}</ThemedText>
              <ThemedText variant="footnote" color={statusTone(inv.status)}>
                {t(`documentStatus.${inv.status === 'partial' ? 'partially_paid' : inv.status}`, { defaultValue: inv.status })}
              </ThemedText>
            </View>
          </View>
        ))}
      </Section>
    );
  }

  function renderRanked(
    title: string,
    rows: { key: string; name: string; total: string; sub: string; value: number }[],
    color: string,
  ) {
    if (!rows.length) return null;
    const max = Math.max(...rows.map((r) => r.value));
    return (
      <Section title={title}>
        {rows.map((r, idx) => (
          <View key={r.key} style={styles.rankRow}>
            <ThemedText variant="footnote" tabular style={styles.rankIndex}>{idx + 1}</ThemedText>
            <View style={styles.rankContent}>
              <View style={styles.rankHead}>
                <ThemedText variant="rowTitle" numberOfLines={2} style={styles.flex}>{r.name}</ThemedText>
                <ThemedText variant="rowTitle" tabular numberOfLines={1} style={styles.rankTotal}>{formatMoney(r.total)}</ThemedText>
              </View>
              <HorizontalBar value={r.value} max={max} color={color} />
              <ThemedText variant="footnote">{r.sub}</ThemedText>
            </View>
          </View>
        ))}
      </Section>
    );
  }

  function renderTopClients(clients: TopClientItem[]) {
    return renderRanked(
      t('reports.salesAnalysis.topClients'),
      clients.map((c, idx) => ({
        key: `${c.clientId ?? idx}`,
        name: c.clientName ?? '—',
        total: c.total,
        sub: `${c.count} ${t('reports.salesAnalysis.invoices')}`,
        value: parseFloat(c.total),
      })),
      colors.primary,
    );
  }

  function renderTopProducts(products: TopProductItem[]) {
    return renderRanked(
      t('reports.salesAnalysis.topProducts'),
      products.map((p, idx) => ({
        key: `${p.productCode ?? idx}-${idx}`,
        name: p.description,
        total: p.total,
        sub: `${formatQuantity(p.quantity)} ${t('reports.salesAnalysis.pieces')}`,
        value: parseFloat(p.total),
      })),
      colors.info,
    );
  }

  return (
    <ScrollView
      style={commonStyles.screen}
      contentContainerStyle={[styles.content, { paddingBottom: TAB_BAR_INSET }]}
      keyboardShouldPersistTaps="handled"
    >
      <Section title={t('reports.period')}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
          {presets.map((p) => (
            <Chip key={p.key} label={p.label} selected={preset === p.key} onPress={() => setPreset(p.key)} />
          ))}
        </ScrollView>
        {preset === 'custom' ? (
          <View style={styles.customRow}>
            <TextField
              style={styles.flex}
              label={t('reports.salesAnalysis.dateFrom')}
              value={customFrom}
              onChangeText={setCustomFrom}
              placeholder="YYYY-MM-DD"
              autoCapitalize="none"
              keyboardType="numeric"
            />
            <TextField
              style={styles.flex}
              label={t('reports.salesAnalysis.dateTo')}
              value={customTo}
              onChangeText={setCustomTo}
              placeholder="YYYY-MM-DD"
              autoCapitalize="none"
              keyboardType="numeric"
            />
          </View>
        ) : (
          <KeyValueRow tabular label={t('reports.period')} value={`${formatDisplayDate(dateFrom)} — ${formatDisplayDate(dateTo)}`} />
        )}
      </Section>

      {isLoading ? (
        <LoadingScreen />
      ) : !report ? (
        <EmptyState icon="trending-up-outline" title={t('reports.salesAnalysis.noData')} />
      ) : (
        <>
          <View style={[styles.hero, { backgroundColor: colors.surface }]}>
            <ThemedText variant="groupLabel">
              {`${t('reports.salesAnalysis.annualTotal')} ${report.kpiSummary.annualTotal.year}`}
            </ThemedText>
            <ThemedText variant="largeTitle" tabular adjustsFontSizeToFit numberOfLines={1}>
              {formatMoney(report.kpiSummary.annualTotal.amount)}
            </ThemedText>
            {yoyBadge(report) ? <ThemedText variant="footnote" color="success">{yoyBadge(report)}</ThemedText> : null}
          </View>

          <Section>
            <KeyValueRow
              tabular
              label={`${t('reports.salesAnalysis.periodInvoiced')} (${report.kpiSummary.periodInvoiced.count} ${t('reports.salesAnalysis.invoices')})`}
              value={formatMoney(report.kpiSummary.periodInvoiced.total)}
            />
            <KeyValueRow
              tabular
              label={`${t('reports.salesAnalysis.periodCollected')} (${report.kpiSummary.periodCollected.count} ${t('reports.salesAnalysis.invoices')})`}
              value={formatMoney(report.kpiSummary.periodCollected.total)}
            />
            <KeyValueRow
              tabular
              strong
              label={`${t('reports.salesAnalysis.periodOutstanding')} (${report.kpiSummary.periodOutstanding.count} ${t('reports.salesAnalysis.invoices')})`}
              value={formatMoney(report.kpiSummary.periodOutstanding.total)}
            />
          </Section>

          {renderMonthlyRevenue(report)}
          {renderRecentInvoices(report.recentInvoices)}
          {renderTopClients(report.topClients)}
          {renderTopProducts(report.topProducts)}
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { paddingHorizontal: spacing.md, paddingTop: spacing.sm, gap: spacing.sm },
  chips: { paddingHorizontal: spacing.md, paddingVertical: spacing.smd, gap: spacing.sm },
  customRow: { flexDirection: 'row', gap: spacing.sm, padding: spacing.md, paddingTop: spacing.xs },
  hero: { borderRadius: borderRadius.group, padding: spacing.md, gap: spacing.xs },
  groupTitle: { marginTop: spacing.mdl, marginBottom: spacing.sm, marginHorizontal: spacing.md },
  chartCard: { borderRadius: borderRadius.group, padding: spacing.md, gap: spacing.smd },
  monthBlock: { gap: spacing.xs },
  seriesBlock: { gap: 2 },
  seriesHead: { flexDirection: 'row', alignItems: 'baseline', gap: spacing.sm },
  barTrack: { height: 6, borderRadius: 3, overflow: 'hidden' },
  barFill: { height: 6, borderRadius: 3 },
  barValue: { flexShrink: 0, textAlign: 'right' },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 60,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    gap: spacing.smd,
  },
  rowText: { flex: 1, minWidth: 0 },
  rowRight: { alignItems: 'flex-end' },
  rankRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm, padding: spacing.md },
  rankIndex: { width: 20, paddingTop: 2 },
  rankContent: { flex: 1, gap: spacing.xs },
  rankHead: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  rankTotal: { flexShrink: 0 },
});
