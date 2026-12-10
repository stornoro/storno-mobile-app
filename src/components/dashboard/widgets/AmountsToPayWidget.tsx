import React from 'react';
import { useTranslation } from 'react-i18next';
import { MetricCard } from '../MetricCard';
import { formatMoney } from '../../../utils/money';
import type { PaymentSummary } from '../../../types';

interface Props {
  payments: PaymentSummary;
}

export function AmountsToPayWidget({ payments }: Props) {
  const { t } = useTranslation();
  return (
    <MetricCard
      icon="card-outline"
      tone="warning"
      label={t('dashboard.widgets.amounts-to-pay-card.name')}
      value={formatMoney(payments.outstandingAmount)}
    />
  );
}
