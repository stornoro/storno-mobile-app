import React from 'react';
import { ActivityIndicator } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useQuery } from '@tanstack/react-query';
import { MetricCard } from '../MetricCard';
import { ThemedText } from '../../ui/ThemedText';
import { useTheme } from '../../../hooks/useTheme';
import { formatMoney } from '../../../utils/money';
import { formatDate } from '../../../utils/date';
import { dashboardApi } from '../../../api/dashboard';

export function CashBalanceWidget() {
  const { colors } = useTheme();
  const { t } = useTranslation();

  const { data, isLoading } = useQuery({
    queryKey: ['cash-register-balance'],
    queryFn: () => dashboardApi.cashRegisterBalance().then(r => r.data),
    staleTime: 60_000,
  });

  const configured = !isLoading && !!data?.configured;

  return (
    <MetricCard
      icon="cash-outline"
      tone="info"
      label={t('dashboard.widgets.cash-balance-card.name')}
      value={configured ? formatMoney(data?.currentBalance ?? '0', data?.currency ?? 'RON') : undefined}
    >
      {isLoading ? (
        <ActivityIndicator size="small" color={colors.info} style={{ alignSelf: 'flex-start' }} />
      ) : configured ? (
        <ThemedText variant="footnote" tabular>
          {t('dashboard.cashOpening')}: {formatMoney(data?.openingBalance ?? '0', data?.currency ?? 'RON')} · {t('dashboard.cashSince')} {formatDate(data?.openingBalanceDate)}
        </ThemedText>
      ) : (
        <ThemedText variant="footnote">{t('dashboard.cashBalanceDesc')}</ThemedText>
      )}
    </MetricCard>
  );
}
