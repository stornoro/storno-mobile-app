import React, { useMemo } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { MoneyText } from '../../ui/MoneyText';
import { useTheme } from '../../../hooks/useTheme';
import { spacing, createTypography, type ThemeColors } from '../../../theme';
import { dashboardConfigApi } from '../../../api/dashboardConfig';
import { useCompanyStore } from '../../../stores/companyStore';

export function TopOutstandingClientsWidget() {
  const { colors, typography, commonStyles } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { t } = useTranslation();
  const selectedCompanyId = useCompanyStore((s) => s.selectedCompanyId);

  const { data, isLoading } = useQuery({
    queryKey: ['topOutstandingClients', selectedCompanyId],
    queryFn: () =>
      dashboardConfigApi.getTopOutstandingClients({ limit: 5 }).then((r) => r.data),
    enabled: !!selectedCompanyId,
  });

  if (isLoading || !data?.clients?.length) return null;

  return (
    <View style={commonStyles.card}>
      <Text style={[typography.rowTitle, styles.title]}>
        {t('dashboard.widgets.top-outstanding-clients.name')}
      </Text>
      {data.clients.map((client, index) => (
        <View key={client.id} style={styles.row}>
          <Text style={styles.rank}>{index + 1}</Text>
          <Text style={[typography.bodyLarge, styles.name]} numberOfLines={1}>{client.name}</Text>
          <MoneyText amount={client.amount} currency={data.currency} style={[styles.amount, { color: colors.error }]} />
        </View>
      ))}
    </View>
  );
}

function createStyles(colors: ThemeColors) {
  const typography = createTypography(colors);
  return StyleSheet.create({
    title: {
      marginBottom: spacing.md,
    },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingVertical: spacing.xs + 2,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: colors.separator,
      gap: spacing.sm,
    },
    rank: {
      ...typography.footnote,
      width: 20,
      fontWeight: '700',
      color: colors.textTertiary,
      textAlign: 'center',
    },
    name: {
      flex: 1,
    },
    amount: {
      fontVariant: ['tabular-nums'],
    },
  });
}
