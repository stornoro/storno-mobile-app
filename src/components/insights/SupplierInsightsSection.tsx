import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { insightsApi } from '../../api/insights';
import type { PriceTrendItem, SupplierInsights } from '../../types';
import { spacing } from '../../theme';
import { useTheme } from '../../hooks/useTheme';
import { priceHeadline, priceWatchAsItem } from '../../utils/insights';
import { Section } from '../ui/Section';
import { ThemedText } from '../ui/ThemedText';
import { InsightsCard, InsightsLabel, InsightsSkeleton, InsightsTakeaway, MetricRow, TopItemsList } from './InsightsBlocks';
import { MonthlyCard } from './MonthlyCard';
import { PriceTrendList } from './PriceTrendList';
import { useInsightsFormat } from './useInsightsFormat';

export const supplierInsightsKey = (uuid: string) => ['supplier-insights', uuid];

/** Price trends first, then purchases, what is payable, monthly purchases and top items. */
export function SupplierInsightsSection({ supplierId }: { supplierId: string }) {
  const fmt = useInsightsFormat();
  const { t, money, percent, signedPercent, date, monthLong } = fmt;
  const { data, isLoading } = useQuery({
    queryKey: supplierInsightsKey(supplierId),
    queryFn: () => insightsApi.supplier(supplierId),
    enabled: !!supplierId,
    staleTime: 60_000,
  });

  if (isLoading) return <InsightsSkeleton />;
  if (!data) return null;

  const { purchases, payable, monthly } = data;
  const noData = purchases.invoiceCount === 0 && monthly.every((m) => Number(m.net) === 0);
  if (noData) {
    return (
      <View>
        <InsightsLabel>{t('insights.summary')}</InsightsLabel>
        <InsightsCard takeaway={t('insights.empty.supplier')} />
      </View>
    );
  }

  const overdueTotals = payable.totals.filter((x) => Number(x.overdue) > 0);
  const hasOverdue = overdueTotals.length > 0;
  const lastMonth = monthly[monthly.length - 1];
  const prevMonth = monthly[monthly.length - 2];

  const purchasesDetail = purchases.share === null
    ? t('insights.supplier.purchasesCount', { count: purchases.invoiceCount })
    : t('insights.supplier.purchasesShare', { percent: percent(purchases.share), amount: money(purchases.companyNet, data.currency) });

  const monthCompare = purchases.monthChangePercent === null
    ? (prevMonth ? t('insights.noBaseDetail', { month: monthLong(prevMonth.month) }) : undefined)
    : t('insights.supplier.vsPrevious', { percent: signedPercent(purchases.monthChangePercent), amount: money(purchases.previousMonthNet, data.currency) });

  let payableDetail: string;
  if (!payable.openCount) payableDetail = t('insights.supplier.nothingOpen');
  else if (hasOverdue) {
    payableDetail = `${t('insights.supplier.openCount', { count: payable.openCount })} · ${overdueTotals.map((x) => t('insights.supplier.overdue', { amount: money(x.overdue, x.currency) })).join(', ')}`;
  } else payableDetail = `${t('insights.supplier.openCount', { count: payable.openCount })} · ${t('insights.supplier.nothingOverdue')}`;

  return (
    <View>
      <InsightsLabel>{t('insights.summary')}</InsightsLabel>
      <ThemedText variant="footnote" style={styles.period}>
        {t('insights.last12Months')}
        {data.updatedAt ? ` · ${t('insights.updatedAt', { date: date(data.updatedAt) })}` : ''}
      </ThemedText>

      <PricesBlock data={data} />

      <Section style={styles.gap}>
        <MetricRow label={t('insights.supplier.purchases')} value={money(purchases.net, data.currency)} detail={purchasesDetail} />
        {lastMonth ? (
          <MetricRow label={t('insights.supplier.thisMonth', { month: monthLong(lastMonth.month) })} value={money(purchases.currentMonthNet, data.currency)} detail={monthCompare} />
        ) : null}
        <MetricRow
          label={t('insights.supplier.payable')}
          value={payable.totals.length ? payable.totals.map((x) => money(x.total, x.currency)) : money(0, data.currency)}
          detail={payableDetail}
          detailColor={hasOverdue ? 'error' : undefined}
        />
      </Section>

      <View style={styles.gap}>
        <MonthlyCard monthly={monthly} currency={data.currency} title={t('insights.supplier.monthlyTitle')} kind="purchases" />
      </View>

      {data.topItems.length ? (
        <Section
          title={t('insights.supplier.topItemsTitle')}
          footer={data.topItems[0]!.share === null ? undefined : t('insights.topItems.supplier', { name: data.topItems[0]!.name || '-', percent: percent(data.topItems[0]!.share) })}
        >
          <TopItemsList items={data.topItems} currency={data.currency} />
        </Section>
      ) : null}

      {payable.next.length ? (
        <NextPayments data={data} moreCount={payable.openCount - payable.next.length} />
      ) : null}
    </View>
  );
}

/** Headline from `prices`, or from the older price watch when the server has no `prices` yet. */
function PricesBlock({ data }: { data: SupplierInsights }) {
  const { t, money, percent, number, monthLong } = useInsightsFormat();
  const prices = data.prices ?? null;
  const watch = data.priceWatch;

  if (prices) {
    if (!prices.items.length) {
      return <InsightsCard title={t('insights.prices.title')} takeaway={t('insights.prices.empty')} />;
    }
    const head = priceHeadline(prices);
    const title = head.kind === 'up' ? t('insights.prices.up', { percent: percent(head.percent) })
      : head.kind === 'down' ? t('insights.prices.down', { percent: percent(head.percent) })
        : t('insights.prices.stable');
    const parts: string[] = [];
    if (prices.up) parts.push(t('insights.prices.upCount', { count: prices.up }));
    if (prices.down) parts.push(t('insights.prices.downCount', { count: prices.down }));
    if (prices.stable) parts.push(t('insights.prices.stableCount', { count: prices.stable }));
    return (
      <View>
        <InsightsTakeaway
          eyebrow={t('insights.prices.title')}
          title={title}
          detail={[parts.join(' · '), head.kind === 'none' ? '' : t('insights.prices.weighted')].filter(Boolean).join('\n')}
          tone={head.kind === 'up' ? 'warning' : head.kind === 'down' ? 'success' : 'primary'}
        />
        <PriceTrendList items={prices.items} footer={t('insights.prices.footer')} />
      </View>
    );
  }

  if (!watch) return null;
  const item: PriceTrendItem = priceWatchAsItem(watch, data.topItems);
  const unit = item.unit ? ` / ${item.unit}` : '';
  const price = (v: string) => `${money(v, watch.currency)}${unit}`;
  return (
    <View>
      <InsightsTakeaway
        eyebrow={t('insights.supplier.watchEyebrow')}
        title={t('insights.supplier.watchTitle', { name: watch.name || '-', price: price(watch.unitPrice), percent: percent(watch.changePercent) })}
        detail={t('insights.supplier.watchDetail', { previous: price(watch.previousPrice), month: monthLong(watch.previousMonth) })}
        tone="warning"
      >
        <ThemedText variant="bodyMedium" style={{ fontWeight: '600' }}>
          {t('insights.supplier.watchAction')}
          <ThemedText variant="bodyMedium">{` ${t('insights.supplier.watchImpact', { quantity: number(watch.quantity), amount: money(watch.impact, watch.currency) })}`}</ThemedText>
        </ThemedText>
      </InsightsTakeaway>
      <PriceTrendList items={[item]} />
    </View>
  );
}

function NextPayments({ data, moreCount }: { data: SupplierInsights; moreCount: number }) {
  const { colors } = useTheme();
  const router = useRouter();
  const { t, money, date } = useInsightsFormat();
  return (
    <Section title={t('insights.supplier.nextTitle')} footer={moreCount > 0 ? t('insights.supplier.moreOpen', { count: moreCount }) : undefined}>
      {data.payable.next.map((row) => (
        <Pressable
          key={row.invoiceId}
          onPress={() => router.push(`/(tabs)/invoices/${row.invoiceId}` as any)}
          accessibilityRole="button"
          style={({ pressed }) => [styles.next, pressed ? { backgroundColor: colors.surfaceVariant } : null]}
        >
          <View style={styles.nextMain}>
            <ThemedText variant="bodyLarge">{row.number}</ThemedText>
            <ThemedText variant="footnote" color={row.overdue ? 'error' : undefined}>
              {row.dueDate ? t('insights.supplier.dueOn', { date: date(row.dueDate) }) : t('insights.supplier.noDueDate')}
            </ThemedText>
          </View>
          <ThemedText variant="bodyLarge" tabular color={row.overdue ? 'error' : undefined} style={{ fontWeight: '600' }}>
            {money(row.balance, row.currency)}
          </ThemedText>
        </Pressable>
      ))}
    </Section>
  );
}

const styles = StyleSheet.create({
  gap: { marginTop: spacing.smd },
  period: { marginHorizontal: spacing.md, marginBottom: spacing.sm },
  next: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.md, paddingHorizontal: spacing.md, paddingVertical: spacing.smd, minHeight: 44 },
  nextMain: { flex: 1 },
});
