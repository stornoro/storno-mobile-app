import React from 'react';
import { Text, TextStyle, StyleProp } from 'react-native';
import { formatMoney } from '../../utils/money';
import { useTheme } from '../../hooks/useTheme';

interface Props {
  amount: string | number;
  currency?: string;
  style?: StyleProp<TextStyle>;
  large?: boolean;
  /** Hero number with the currency as a smaller suffix. */
  hero?: boolean;
}

export function MoneyText({ amount, currency = 'RON', style, large, hero }: Props) {
  const { colors, typography } = useTheme();
  const full = formatMoney(amount, currency);

  if (hero) {
    const suffix = ` ${currency}`;
    const number = full.endsWith(suffix) ? full.slice(0, -suffix.length) : full;
    return (
      <Text style={[typography.largeTitle, { fontVariant: ['tabular-nums'] }, style]} accessibilityLabel={full}>
        {number}
        <Text style={[typography.rowTitle, { color: colors.textSecondary }]}>{suffix}</Text>
      </Text>
    );
  }

  return <Text style={[large ? typography.moneyLarge : typography.money, style]}>{full}</Text>;
}
