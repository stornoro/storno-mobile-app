import React from 'react';
import { useTranslation } from 'react-i18next';
import { MetricCard } from '../MetricCard';
import { StatDelta } from '../StatDelta';
import { formatMoney } from '../../../utils/money';
import type { DashboardStats } from '../../../types';

interface Props {
  stats: DashboardStats;
  onPress?: () => void;
}

export function ExpensesWidget({ stats, onPress }: Props) {
  const { t } = useTranslation();
  const amount = stats.amountsByDirection?.incoming ?? '0';
  return (
    <MetricCard
      icon="trending-down-outline"
      tone="error"
      label={t('dashboard.widgets.expenses-card.name')}
      value={formatMoney(amount)}
      onPress={onPress}
    >
      <StatDelta current={amount} previous={stats.previousPeriod?.amountsByDirection.incoming} invertSemantic />
    </MetricCard>
  );
}
