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

export function SalesWidget({ stats, onPress }: Props) {
  const { t } = useTranslation();
  const amount = stats.amountsByDirection?.outgoing ?? '0';
  return (
    <MetricCard
      icon="trending-up-outline"
      tone="success"
      label={t('dashboard.widgets.sales-card.name')}
      value={formatMoney(amount)}
      valueColor="success"
      onPress={onPress}
    >
      <StatDelta current={amount} previous={stats.previousPeriod?.amountsByDirection.outgoing} />
    </MetricCard>
  );
}
