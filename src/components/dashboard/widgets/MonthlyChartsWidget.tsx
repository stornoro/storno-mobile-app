import React, { useMemo } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useTheme } from '../../../hooks/useTheme';
import { spacing, borderRadius, createTypography, type ThemeColors } from '../../../theme';
import type { DashboardStats } from '../../../types';

interface Props {
  monthlyTotals: DashboardStats['monthlyTotals'];
}

export function MonthlyChartsWidget({ monthlyTotals }: Props) {
  const { colors, typography, commonStyles } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { t } = useTranslation();

  const months = monthlyTotals?.slice(-6) ?? [];
  if (months.length === 0) return null;

  // Buckets come as YYYY-MM (monthly) or YYYY-MM-DD (daily, for short periods).
  const formatBucket = (key: string) => {
    const parts = key.split('-').map(Number);
    if (parts.length === 3) {
      return new Date(parts[0]!, parts[1]! - 1, parts[2]!).toLocaleDateString(undefined, {
        day: 'numeric',
        month: 'short',
      });
    }
    return key;
  };

  const maxVal = Math.max(
    ...months.map((m) => Math.max(parseFloat(m.incoming) || 0, parseFloat(m.outgoing) || 0)),
    1,
  );

  return (
    <View style={commonStyles.card}>
      <Text style={[typography.rowTitle, styles.title]}>{t('dashboard.monthlyOverview')}</Text>
      {months.map((m) => {
        const incVal = parseFloat(m.incoming) || 0;
        const outVal = parseFloat(m.outgoing) || 0;
        return (
          <View key={m.month} style={styles.barRow}>
            <Text style={styles.barLabel}>{formatBucket(m.month)}</Text>
            <View style={styles.barContainer}>
              {incVal > 0 && (
                <View style={[styles.bar, styles.barIncoming, { width: `${(incVal / maxVal) * 100}%` }]} />
              )}
              {outVal > 0 && (
                <View style={[styles.bar, styles.barOutgoing, { width: `${(outVal / maxVal) * 100}%` }]} />
              )}
            </View>
          </View>
        );
      })}
      <View style={styles.legend}>
        <View style={styles.legendItem}>
          <View style={[styles.legendDot, { backgroundColor: colors.success }]} />
          <Text style={typography.footnote}>{t('common.incoming')}</Text>
        </View>
        <View style={styles.legendItem}>
          <View style={[styles.legendDot, { backgroundColor: colors.error }]} />
          <Text style={typography.footnote}>{t('common.outgoing')}</Text>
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
    barRow: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingVertical: spacing.xs + 2,
    },
    barLabel: {
      ...typography.footnote,
      width: 60,
      fontVariant: ['tabular-nums'],
    },
    barContainer: {
      flex: 1,
      gap: 3,
    },
    bar: {
      height: 14,
      borderRadius: borderRadius.sm,
      minWidth: 2,
    },
    barIncoming: { backgroundColor: colors.success + 'CC' },
    barOutgoing: { backgroundColor: colors.error + 'AA' },
    legend: {
      flexDirection: 'row',
      justifyContent: 'center',
      gap: spacing.lg,
      marginTop: spacing.sm,
      paddingTop: spacing.sm,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: colors.separator,
    },
    legendItem: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
    legendDot: { width: 8, height: 8, borderRadius: 4 },
  });
}
