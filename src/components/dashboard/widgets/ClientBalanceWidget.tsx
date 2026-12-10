import React from 'react';
import { useTranslation } from 'react-i18next';
import { MetricCard } from '../MetricCard';
import { StatDelta } from '../StatDelta';
import { formatMoney } from '../../../utils/money';
import type { DashboardStats } from '../../../types';

interface Props {
  stats: DashboardStats;
}

export function ClientBalanceWidget({ stats }: Props) {
  const { t } = useTranslation();

  const net =
    parseFloat(stats.amountsByDirection?.incoming ?? '0') -
    parseFloat(stats.amountsByDirection?.outgoing ?? '0');
  const isPositive = net >= 0;

  return (
    <MetricCard
      icon={isPositive ? 'trending-up' : 'trending-down'}
      tone={isPositive ? 'success' : 'error'}
      label={t('dashboard.widgets.client-balance-card.name')}
      value={formatMoney(Math.abs(net).toFixed(2))}
      valueColor={isPositive ? 'success' : 'error'}
    >
      <StatDelta current={stats.clientCount} previous={stats.previousPeriod?.clientCount} />
    </MetricCard>
  );
}
