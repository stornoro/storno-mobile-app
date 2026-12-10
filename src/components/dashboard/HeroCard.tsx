import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useTheme } from '../../hooks/useTheme';
import { spacing } from '../../theme';
import { formatMoney } from '../../utils/money';
import type { DashboardStats } from '../../types';

interface Props {
  stats: DashboardStats;
  onPress?: () => void;
}

const HERO_RADIUS = 20;

function split(amount: string | number, currency: string) {
  return formatMoney(amount, currency).slice(0, -(currency.length + 1));
}

/** The one filled card of the home screen: what is still to be collected, then income and expenses. */
export function HeroCard({ stats, onPress }: Props) {
  const { colors, typography, isDark } = useTheme();
  const { t } = useTranslation();
  const payments = stats.payments;
  const outstanding = payments?.outstandingAmount ?? '0';
  const outstandingCount = payments?.outstandingCount ?? 0;
  const overdueCount = payments?.overdueCount ?? 0;
  const invoices = t('dashboard.invoiceCount', { count: outstandingCount });
  const subtitle = overdueCount > 0 ? t('dashboard.heroSubtitle', { invoices, overdue: overdueCount }) : invoices;
  const currency = 'RON';
  // Full opacity in dark mode: the primary is lighter there and a faded label would lose contrast.
  const soft = { color: colors.onPrimary, opacity: isDark ? 1 : 0.85 } as const;

  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : 'summary'}
      accessibilityLabel={`${t('dashboard.outstandingReceivables')}: ${formatMoney(outstanding, currency)}. ${subtitle}`}
      style={({ pressed }) => [styles.card, { backgroundColor: colors.primary, opacity: pressed ? 0.9 : 1 }]}
    >
      <Text style={[typography.footnote, styles.label, soft]}>{t('dashboard.outstandingReceivables')}</Text>
      <Text style={[typography.largeTitle, styles.amount, { color: colors.onPrimary }]} numberOfLines={1} adjustsFontSizeToFit>
        {split(outstanding, currency)} <Text style={[typography.bodyLarge, styles.currency, { color: colors.onPrimary }]}>{currency}</Text>
      </Text>
      <Text style={[typography.footnote, soft]}>{subtitle}</Text>
      <View style={[styles.pair, { borderTopColor: colors.onPrimary + '38' }]}>
        <View style={styles.half}>
          <Text style={[typography.footnote, soft]}>{t('dashboard.heroIncome')}</Text>
          <Text style={[typography.bodyLarge, styles.pairValue, { color: colors.onPrimary }]} numberOfLines={1}>
            {split(stats.amountsByDirection?.outgoing ?? '0', currency)}
          </Text>
        </View>
        <View style={styles.half}>
          <Text style={[typography.footnote, soft]}>{t('dashboard.heroExpenses')}</Text>
          <Text style={[typography.bodyLarge, styles.pairValue, { color: colors.onPrimary }]} numberOfLines={1}>
            {split(stats.amountsByDirection?.incoming ?? '0', currency)}
          </Text>
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { marginHorizontal: spacing.md, marginTop: spacing.md, padding: spacing.mdl, borderRadius: HERO_RADIUS },
  label: { fontWeight: '600' },
  amount: { marginTop: spacing.xs, fontVariant: ['tabular-nums'] },
  currency: { fontWeight: '600' },
  pair: {
    flexDirection: 'row',
    gap: spacing.smd,
    marginTop: spacing.md,
    paddingTop: 14,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  half: { flex: 1, minWidth: 0 },
  pairValue: { fontWeight: '600', fontVariant: ['tabular-nums'] },
});
