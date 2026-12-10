import React, { useMemo } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useTranslation } from 'react-i18next';
import { MoneyText } from '../ui/MoneyText';
import { spacing, type ThemeColors, createTypography } from '../../theme';
import { useTheme } from '../../hooks/useTheme';
import type { PaymentSummary } from '../../types';

interface Props {
  payments: PaymentSummary;
}

export function DueTodayCard({ payments }: Props) {
  const { colors, typography, commonStyles, isDark } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { t } = useTranslation();

  return (
    <View style={commonStyles.card}>
      <Text style={[typography.rowTitle, styles.title]}>{t('dashboard.totalDue')}</Text>
      <View style={styles.columns}>
        <View style={styles.column}>
          <View style={[styles.indicator, { backgroundColor: colors.error }]} />
          <Text style={styles.columnLabel}>{t('dashboard.dueToday')}</Text>
          <MoneyText amount={payments.overdueAmount} style={styles.amount} />
        </View>
        <View style={styles.divider} />
        <View style={styles.column}>
          <View style={[styles.indicator, { backgroundColor: colors.warning }]} />
          <Text style={styles.columnLabel}>{t('dashboard.dueIn7Days')}</Text>
          <MoneyText amount={payments.outstandingAmount} style={styles.amount} />
        </View>
      </View>
    </View>
  );
}

function createStyles(colors: ThemeColors) {
  const typography = createTypography(colors);
  return StyleSheet.create({
  title: {
    marginBottom: spacing.md,
  },
  columns: {
    flexDirection: 'row',
  },
  column: {
    flex: 1,
    alignItems: 'center',
  },
  indicator: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginBottom: spacing.xs,
  },
  columnLabel: {
    ...typography.footnote,
    marginBottom: spacing.xs,
  },
  amount: {
    fontWeight: '700',
  },
  divider: {
    width: StyleSheet.hairlineWidth,
    backgroundColor: colors.separator,
    marginVertical: spacing.xs,
  },
});
}
