import React, { useState } from 'react';
import type { InsightsMonthPoint } from '../../types';
import { bestIndex, riseStreak } from '../../utils/insights';
import { InsightsCard } from './InsightsBlocks';
import { MonthlyBarChart } from './charts';
import { useInsightsFormat } from './useInsightsFormat';

/** Twelve months of sales or purchases, with the best month (or a rising run) as the takeaway. */
export function MonthlyCard({
  monthly,
  currency,
  title,
  kind,
}: {
  monthly: InsightsMonthPoint[];
  currency: string;
  title: string;
  kind: 'sales' | 'purchases';
}) {
  const { t, money, compact, monthShort, monthLong } = useInsightsFormat();
  const [selected, setSelected] = useState<number | null>(null);

  const values = monthly.map((m) => Number(m.net) || 0);
  const labels = monthly.map((m, i) => monthShort(m.month, i === 0 || m.month.endsWith('-01')));
  const streak = riseStreak(values);
  const best = bestIndex(values);

  let takeaway = '';
  let detail: string | undefined;
  if (selected !== null && monthly[selected]) {
    takeaway = t('insights.monthly.selected', { month: monthLong(monthly[selected]!.month), amount: money(monthly[selected]!.net, currency) });
  } else if (kind === 'purchases' && streak >= 2) {
    takeaway = t('insights.monthly.streak', { count: streak });
    // first and last of the run only: twelve amounts in a row do not read on a phone
    detail = t('insights.monthly.streakDetail', {
      first: money(monthly[values.length - 1 - streak]!.net, currency),
      last: money(monthly[values.length - 1]!.net, currency),
      month: monthLong(monthly[values.length - 1 - streak]!.month),
    });
  } else if (best >= 0) {
    takeaway = t(kind === 'sales' ? 'insights.monthly.bestSales' : 'insights.monthly.bestPurchases', {
      month: monthLong(monthly[best]!.month),
      amount: money(monthly[best]!.net, currency),
    });
    if (best >= 1 && values[best]! !== values[best - 1]!) {
      const diff = values[best]! - values[best - 1]!;
      detail = t(diff > 0 ? 'insights.monthly.above' : 'insights.monthly.below', {
        amount: money(Math.abs(diff), currency),
        month: monthLong(monthly[best - 1]!.month),
      });
    }
  }

  return (
    <InsightsCard title={title} takeaway={takeaway || undefined} detail={detail} caption={t('insights.monthly.currentMonthNote')}>
      <MonthlyBarChart
        labels={labels}
        values={values}
        format={compact}
        selected={selected}
        onSelect={(i) => setSelected((cur) => (cur === i ? null : i))}
        accessibilityLabel={title}
      />
    </InsightsCard>
  );
}
