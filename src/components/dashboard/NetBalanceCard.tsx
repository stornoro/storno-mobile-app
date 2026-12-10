import React, { useMemo } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Icon } from '../ui/Icon';
import { useTranslation } from 'react-i18next';
import { MoneyText } from '../ui/MoneyText';
import { spacing, type ThemeColors, createTypography } from '../../theme';
import { useTheme } from '../../hooks/useTheme';

interface Props {
  revenue: string;
  expenses: string;
}

export function NetBalanceCard({ revenue, expenses }: Props) {
  const { colors, typography, commonStyles, isDark } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { t } = useTranslation();
  const net = parseFloat(revenue || '0') - parseFloat(expenses || '0');
  const isPositive = net >= 0;

  return (
    <View style={commonStyles.card}>
      <Text style={[typography.rowTitle, styles.title]}>{t('dashboard.netBalance')}</Text>
      <View style={styles.row}>
        <View style={[styles.badge, { backgroundColor: (isPositive ? colors.success : colors.error) + '15' }]}>
          <Icon
            name={isPositive ? 'trending-up' : 'trending-down'}
            size={18}
            color={isPositive ? colors.success : colors.error}
          />
        </View>
        <MoneyText
          amount={Math.abs(net).toFixed(2)}
          style={[styles.amount, { color: isPositive ? colors.success : colors.error }]}
        />
      </View>
      <Text style={styles.label}>
        {isPositive ? t('dashboard.profit') : t('dashboard.loss')}
      </Text>
    </View>
  );
}

function createStyles(colors: ThemeColors) {
  const typography = createTypography(colors);
  return StyleSheet.create({
  title: {
    marginBottom: spacing.sm,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  badge: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  amount: {
    ...typography.title,
    fontVariant: ['tabular-nums'],
  },
  label: {
    ...typography.footnote,
    marginTop: spacing.xs,
  },
});
}
