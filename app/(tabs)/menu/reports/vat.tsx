import React, { useState, useMemo } from 'react';
import { View, ScrollView, StyleSheet } from 'react-native';
import { Switch } from '../../../../src/components/ui/Switch';
import { showToast } from '../../../../src/utils/feedback';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import { reportApi } from '../../../../src/api/reports';
import { useCompanyStore } from '../../../../src/stores/companyStore';
import { LoadingScreen } from '../../../../src/components/ui/LoadingScreen';
import { EmptyState } from '../../../../src/components/ui/EmptyState';
import { Button, Chip, IconButton, KeyValueRow, ListRow, Section, SegmentedControl, ThemedText } from '../../../../src/components/ui';
import { formatMoney, formatVatRate } from '../../../../src/utils/money';
import { formatDate } from '../../../../src/utils/date';
import { spacing, borderRadius } from '../../../../src/theme';
import { useTheme } from '../../../../src/hooks/useTheme';
import type { VatReport, VatReportParams, VatOssReport } from '../../../../src/types';

const TAB_BAR_INSET = 112;

export default function VatReportScreen() {
  const { colors, commonStyles } = useTheme();
  const { t, i18n } = useTranslation();
  const selectedCompanyId = useCompanyStore((s) => s.selectedCompanyId);
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [mode, setMode] = useState<'month' | 'quarter' | 'year'>('month');
  const [quarterSel, setQuarterSel] = useState(Math.ceil((now.getMonth() + 1) / 3));
  const [direction, setDirection] = useState<'outgoing' | 'incoming' | null>(null);
  const [finalOnly, setFinalOnly] = useState(true);

  const params = useMemo<VatReportParams>(() => {
    const p: VatReportParams = { year };
    if (mode === 'month') p.month = month;
    else if (mode === 'quarter') p.quarter = quarterSel;
    else p.period = 'year';
    if (direction) p.direction = direction;
    // The API leaves drafts out unless finalOnly=0, so send the switch state both ways.
    p.finalOnly = finalOnly ? 1 : 0;
    return p;
  }, [year, month, quarterSel, mode, direction, finalOnly]);

  const { data: report, isLoading } = useQuery({
    queryKey: ['vatReport', selectedCompanyId, params],
    queryFn: () => reportApi.vatReport(params).then((r) => r.data),
    enabled: !!selectedCompanyId,
  });

  // OSS (One Stop Shop) VAT is quarterly: follow the selected quarter, or the quarter of the selected month.
  const quarter = mode === 'quarter' ? quarterSel : Math.ceil(month / 3);
  const periodLabel =
    mode === 'month'
      ? `${t(`reports.months.${month}`)} ${year}`
      : mode === 'quarter'
        ? `T${quarterSel} ${year}`
        : String(year);
  const periodSlug =
    mode === 'month' ? `${year}-${String(month).padStart(2, '0')}` : mode === 'quarter' ? `${year}-T${quarterSel}` : String(year);
  const { data: oss } = useQuery<VatOssReport>({
    queryKey: ['vatOssReport', selectedCompanyId, year, quarter],
    queryFn: () => reportApi.vatOssReport(year, quarter).then((r) => r.data),
    enabled: !!selectedCompanyId,
  });
  const eur = (value: string | null | undefined) => (value == null ? '—' : formatMoney(value, 'EUR'));

  const [exporting, setExporting] = useState(false);

  async function handleExportCsv() {
    if (!report) return;
    setExporting(true);
    try {
      const csv = buildVatCsv(report, periodLabel, t);
      const fileUri = `${FileSystem.cacheDirectory}raport-tva-${periodSlug}.csv`;
      await FileSystem.writeAsStringAsync(fileUri, csv, { encoding: FileSystem.EncodingType.UTF8 });

      setExporting(false);
      const canShare = await Sharing.isAvailableAsync();
      if (canShare) {
        await Sharing.shareAsync(fileUri, { mimeType: 'text/csv', UTI: 'public.comma-separated-values-text' });
      } else {
        showToast.success(t('reports.vatReport'), t('common.export'));
      }
    } catch (err) {
      console.warn('[VAT Export]', err);
      showToast.error(t('error.generic'));
    } finally {
      setExporting(false);
    }
  }

  const netVat = report ? parseFloat(report.netVat) : 0;

  return (
    <ScrollView
      style={commonStyles.screen}
      contentContainerStyle={[styles.content, { paddingBottom: TAB_BAR_INSET }]}
      keyboardShouldPersistTaps="handled"
    >
      <Section title={t('reports.period')}>
        <View style={styles.yearRow}>
          <IconButton icon="chevron-back" accessibilityLabel={String(year - 1)} onPress={() => setYear(year - 1)} />
          <ThemedText variant="rowTitle" tabular>{year}</ThemedText>
          <IconButton icon="chevron-forward" accessibilityLabel={String(year + 1)} onPress={() => setYear(year + 1)} />
        </View>
        <View style={styles.controls}>
          <SegmentedControl
            value={mode}
            onChange={setMode}
            options={[
              { value: 'month', label: t('reports.filters.modeMonth') },
              { value: 'quarter', label: t('reports.filters.modeQuarter') },
              { value: 'year', label: t('reports.filters.modeYear') },
            ]}
          />
        </View>
        {mode === 'month' ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
            {Array.from({ length: 12 }, (_, i) => (
              <Chip
                key={i}
                label={t(`reports.months.${i + 1}`).slice(0, 3)}
                accessibilityLabel={t(`reports.months.${i + 1}`)}
                selected={month === i + 1}
                onPress={() => setMonth(i + 1)}
              />
            ))}
          </ScrollView>
        ) : null}
        {mode === 'quarter' ? (
          <View style={styles.controls}>
            <SegmentedControl
              value={String(quarterSel)}
              onChange={(v) => setQuarterSel(Number(v))}
              options={[1, 2, 3, 4].map((q) => ({ value: String(q), label: `T${q}` }))}
            />
          </View>
        ) : null}
      </Section>

      <Section>
        <View style={styles.controls}>
          <SegmentedControl
            value={direction ?? 'both'}
            onChange={(v) => setDirection(v === 'both' ? null : (v as 'outgoing' | 'incoming'))}
            options={[
              { value: 'both', label: t('reports.filters.bothDirections') },
              { value: 'outgoing', label: t('reports.filters.outgoingShort') },
              { value: 'incoming', label: t('reports.filters.incomingShort') },
            ]}
          />
        </View>
        <ListRow
          title={t('reports.filters.statusFinal')}
          trailing={<Switch value={finalOnly} onValueChange={setFinalOnly} accessibilityLabel={t('reports.filters.statusFinal')} />}
        />
      </Section>

      {isLoading ? (
        <LoadingScreen />
      ) : !report ? (
        <EmptyState icon="bar-chart-outline" title={t('reports.noData')} />
      ) : (
        <>
          <View style={[styles.hero, { backgroundColor: colors.surface }]}>
            <ThemedText variant="groupLabel">{t('reports.netVat')}</ThemedText>
            <ThemedText
              variant="largeTitle"
              tabular
              color={netVat >= 0 ? 'error' : 'success'}
              adjustsFontSizeToFit
              numberOfLines={1}
            >
              {formatMoney(report.netVat)}
            </ThemedText>
            <ThemedText variant="footnote">{periodLabel}</ThemedText>
          </View>

          <Button
            title={t('reports.exportCsv')}
            icon="share-outline"
            variant="secondary"
            loading={exporting}
            onPress={handleExportCsv}
            style={styles.export}
          />

          <Section title={t('reports.summaryTitle')}>
            <KeyValueRow tabular label={t('reports.outgoing')} value={formatMoney(report.totals.outgoing.vatAmount)} />
            <KeyValueRow tabular label={t('reports.incoming')} value={formatMoney(report.totals.incoming.vatAmount)} />
            <KeyValueRow tabular strong label={t('reports.netVat')} value={formatMoney(report.netVat)} />
          </Section>

          <Section title={t('reports.outgoing')}>
            {Object.entries(report.outgoing).map(([rate, bucket]) => (
              <KeyValueRow key={rate} tabular label={`TVA ${formatVatRate(rate, i18n.language)}`} value={formatMoney(bucket.vatAmount)} />
            ))}
          </Section>

          <Section title={t('reports.incoming')}>
            {Object.entries(report.incoming).map(([rate, bucket]) => (
              <KeyValueRow key={rate} tabular label={`TVA ${formatVatRate(rate, i18n.language)}`} value={formatMoney(bucket.vatAmount)} />
            ))}
          </Section>
        </>
      )}

      {/* OSS (One Stop Shop) quarterly VAT */}
      {oss ? (
        <Section
          title={t('reports.oss.title')}
          footer={t('reports.oss.subtitle', { quarter: `${oss.quarter}/${oss.year}` })}
        >
          {oss.countries.length === 0 ? (
            <ListRow title={t('reports.oss.noData')} titleLines={3} />
          ) : (
            [
              ...(oss.exchange.missing.length > 0
                ? [
                    <View key="missing" style={styles.note}>
                      <ThemedText variant="footnote" color="warning">{t('reports.oss.rateMissing')}</ThemedText>
                    </View>,
                  ]
                : []),
              ...oss.countries.flatMap((c) =>
                c.rates.map((r, i) => (
                  <KeyValueRow
                    key={`${c.country}-${r.vatRate}-${r.currency}`}
                    tabular
                    label={`${i === 0 ? `${c.country} · ` : ''}TVA ${formatVatRate(r.vatRate, i18n.language)} · ${r.vatAmount} ${r.currency}`}
                    value={eur(r.vatAmountEur)}
                  />
                )),
              ),
              <KeyValueRow key="total" tabular strong label={t('reports.oss.totalVatEur')} value={eur(oss.totals.vatAmountEur)} />,
              <KeyValueRow key="due" tabular label={t('reports.oss.dueDate')} value={formatDate(oss.payment.dueDate)} />,
              <KeyValueRow key="ref" label={t('reports.oss.reference')} value={oss.payment.reference} />,
              <KeyValueRow key="iban" label="IBAN" value={oss.payment.iban} />,
            ]
          )}
        </Section>
      ) : null}
    </ScrollView>
  );
}

function buildVatCsv(report: VatReport, periodLabel: string, t: (key: string) => string): string {
  const rows: string[] = [];
  const sep = ',';

  rows.push(`${t('reports.vatReport')} - ${periodLabel}`);
  rows.push('');

  // Outgoing
  rows.push(t('reports.outgoing'));
  rows.push([t('reports.vatAmount') + ' %', t('reports.taxableBase'), t('reports.vatAmount')].join(sep));
  for (const [rate, bucket] of Object.entries(report.outgoing)) {
    rows.push([`${rate}%`, bucket.taxableBase, bucket.vatAmount].join(sep));
  }
  rows.push([t('common.total'), report.totals.outgoing.taxableBase, report.totals.outgoing.vatAmount].join(sep));
  rows.push('');

  // Incoming
  rows.push(t('reports.incoming'));
  rows.push([t('reports.vatAmount') + ' %', t('reports.taxableBase'), t('reports.vatAmount')].join(sep));
  for (const [rate, bucket] of Object.entries(report.incoming)) {
    rows.push([`${rate}%`, bucket.taxableBase, bucket.vatAmount].join(sep));
  }
  rows.push([t('common.total'), report.totals.incoming.taxableBase, report.totals.incoming.vatAmount].join(sep));
  rows.push('');

  // Net
  rows.push([t('reports.netVat'), report.netVat].join(sep));

  return rows.join('\n');
}


const styles = StyleSheet.create({
  content: { paddingHorizontal: spacing.md, paddingTop: spacing.sm, gap: spacing.sm },
  yearRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: spacing.sm },
  controls: { paddingHorizontal: spacing.md, paddingVertical: spacing.sm },
  chips: { paddingHorizontal: spacing.md, paddingBottom: spacing.smd, gap: spacing.sm },
  hero: { borderRadius: borderRadius.group, padding: spacing.md, gap: spacing.xs },
  export: { alignSelf: 'stretch' },
  note: { paddingHorizontal: spacing.md, paddingVertical: spacing.smd },
});
