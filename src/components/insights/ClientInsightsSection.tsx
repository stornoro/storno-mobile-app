import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { insightsApi } from '../../api/insights';
import { spacing } from '../../theme';
import { Section } from '../ui/Section';
import { ThemedText } from '../ui/ThemedText';
import { InsightsCard, InsightsLabel, InsightsSkeleton, InsightsTakeaway, MetricRow, TopItemsList } from './InsightsBlocks';
import { DaysLateChart } from './charts';
import { MonthlyCard } from './MonthlyCard';
import { useInsightsFormat } from './useInsightsFormat';

export const clientInsightsKey = (uuid: string) => ['client-insights', uuid];

/** Payment behaviour, sales figures, monthly sales and top items for one client. */
export function ClientInsightsSection({ clientId }: { clientId: string }) {
  const { t, money, percent, number, date, daysText, monthLong, monthShort } = useInsightsFormat();
  const { data, isLoading } = useQuery({
    queryKey: clientInsightsKey(clientId),
    queryFn: () => insightsApi.client(clientId),
    enabled: !!clientId,
    staleTime: 60_000,
  });

  if (isLoading) return <InsightsSkeleton />;
  if (!data) return null;

  const { payment, sales, monthly } = data;
  const noData = sales.invoiceCount === 0 && monthly.every((m) => Number(m.net) === 0);

  if (noData) {
    return (
      <View>
        <InsightsLabel>{t('insights.summary')}</InsightsLabel>
        <InsightsCard takeaway={t('insights.empty.client')} />
      </View>
    );
  }

  const enough = payment.avgDaysLate !== null && payment.paidCount >= payment.minimum;
  const points = payment.points;
  const lateCount = points.filter((p) => p.daysLate > 0).length;

  let paymentTitle: string;
  if (!enough || payment.avgDaysLate === null) paymentTitle = t('insights.payment.notEnoughTitle');
  else if (Math.round(payment.avgDaysLate) === 0) paymentTitle = t('insights.payment.onTime');
  else paymentTitle = t(payment.avgDaysLate > 0 ? 'insights.payment.late' : 'insights.payment.early', { days: number(Math.abs(payment.avgDaysLate)) });

  let paymentDetail: string;
  if (!enough) {
    paymentDetail = t('insights.payment.notEnoughDetail', { count: payment.paidCount, minimum: payment.minimum, missing: payment.minimum - payment.paidCount });
  } else {
    const parts: string[] = [];
    if (payment.previousAvgDaysLate !== null) parts.push(t('insights.payment.previous', { value: daysText(payment.previousAvgDaysLate) }));
    parts.push(t('insights.payment.basedOn', { count: payment.paidCount }));
    paymentDetail = parts.join(' ');
  }

  const lastInvoiceDetail = sales.daysSinceLastInvoice === null
    ? t('insights.client.noInvoice')
    : sales.daysSinceLastInvoice < 0
      ? undefined
      : sales.daysSinceLastInvoice === 0
        ? t('insights.daysToday')
        : t('insights.daysAgo', { count: sales.daysSinceLastInvoice });

  return (
    <View>
      <InsightsLabel>{t('insights.summary')}</InsightsLabel>
      <ThemedText variant="footnote" style={styles.period}>
        {t('insights.last12Months')}
        {data.updatedAt ? ` · ${t('insights.updatedAt', { date: date(data.updatedAt) })}` : ''}
      </ThemedText>

      <InsightsTakeaway eyebrow={t('insights.payment.eyebrow')} title={paymentTitle} detail={paymentDetail} />

      {enough && points.length ? (
        <View style={styles.gap}>
          <InsightsCard
            title={t('insights.payment.chartTitle', { count: points.length })}
            takeaway={t('insights.payment.lateCount', { late: lateCount, total: points.length })}
            caption={t('insights.payment.chartCaption', { from: monthLong(points[0]!.issueDate.slice(0, 7)), to: monthLong(points[points.length - 1]!.issueDate.slice(0, 7)) })}
          >
            <DaysLateChart
              values={points.map((p) => p.daysLate)}
              labels={points.map((p) => monthShort(p.issueDate.slice(0, 7), true))}
              average={payment.avgDaysLate}
              format={(v) => t('insights.payment.currentAvg', { value: daysText(v) })}
              accessibilityLabel={t('insights.payment.chartTitle', { count: points.length })}
            />
          </InsightsCard>
        </View>
      ) : null}

      <Section style={styles.gap}>
        <MetricRow label={t('insights.client.sales')} value={money(sales.net, data.currency)} detail={t('insights.client.salesCount', { count: sales.invoiceCount })} />
        <MetricRow
          label={t('insights.client.share')}
          value={sales.share === null ? '-' : percent(sales.share)}
          detail={sales.share === null ? undefined : t('insights.client.shareOf', { amount: money(sales.companyNet, data.currency) })}
        />
        <MetricRow label={t('insights.client.lastInvoice')} value={sales.lastInvoiceDate ? date(sales.lastInvoiceDate) : '-'} detail={lastInvoiceDetail} />
      </Section>

      <View style={styles.gap}>
        <MonthlyCard monthly={monthly} currency={data.currency} title={t('insights.client.monthlyTitle')} kind="sales" />
      </View>

      {data.topItems.length ? (
        <Section title={t('insights.client.topItemsTitle')} footer={topFooter(t, data.topItems[0]!, percent)}>
          <TopItemsList items={data.topItems} currency={data.currency} />
        </Section>
      ) : null}
    </View>
  );
}

function topFooter(
  t: (k: string, o?: Record<string, unknown>) => string,
  top: { name: string; share: number | null },
  percent: (n: number) => string,
): string | undefined {
  if (top.share === null) return undefined;
  return t('insights.topItems.client', { name: top.name || '-', percent: percent(top.share) });
}

const styles = StyleSheet.create({
  gap: { marginTop: spacing.smd },
  period: { marginHorizontal: spacing.md, marginBottom: spacing.sm },
});
