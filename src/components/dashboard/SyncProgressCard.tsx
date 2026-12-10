import React, { useMemo } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Icon } from '../ui/Icon';
import { useTranslation } from 'react-i18next';
import { spacing, createTypography, type ThemeColors } from '../../theme';
import { useTheme } from '../../hooks/useTheme';
import type { SyncProgress } from '../../types';

interface Props {
  progress: SyncProgress | null;
}

export function SyncProgressCard({ progress }: Props) {
  const { colors, typography, commonStyles, isDark } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  if (!progress) return null;

  const { t } = useTranslation();
  const pct = progress.total > 0 ? (progress.processed / progress.total) * 100 : 0;

  return (
    <View style={commonStyles.card}>
      <View style={commonStyles.row}>
        <Icon name="sync" size={18} color={colors.primary} style={{ marginRight: spacing.sm }} />
        <Text style={typography.rowTitle}>{t('dashboard.syncProgress')}</Text>
      </View>

      {/* Progress bar */}
      <View style={styles.progressRow}>
        <View style={styles.progressTrack}>
          <View style={[styles.progressFill, { width: `${pct}%` }]} />
        </View>
        <Text style={typography.footnote}>
          {progress.processed}/{progress.total}
        </Text>
      </View>

      {/* Stats grid */}
      {progress.stats && (
        <View style={styles.statsGrid}>
          <View style={styles.statItem}>
            <Text style={styles.statValue}>{progress.stats.newInvoices}</Text>
            <Text style={typography.footnote}>{t('dashboard.newInvoices')}</Text>
          </View>
          <View style={styles.statItem}>
            <Text style={styles.statValue}>{progress.stats.newClients}</Text>
            <Text style={typography.footnote}>{t('dashboard.newClients')}</Text>
          </View>
          <View style={styles.statItem}>
            <Text style={styles.statValue}>{progress.stats.skippedDuplicates}</Text>
            <Text style={typography.footnote}>{t('dashboard.skippedDuplicates')}</Text>
          </View>
          <View style={styles.statItem}>
            <Text style={styles.statValue}>{progress.stats.newProducts}</Text>
            <Text style={typography.footnote}>{t('dashboard.newProducts')}</Text>
          </View>
        </View>
      )}
    </View>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
  progressRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
  progressTrack: {
    flex: 1,
    height: 6,
    backgroundColor: colors.surfaceVariant,
    borderRadius: 3,
    overflow: 'hidden',
  },
  progressFill: {
    height: 6,
    backgroundColor: colors.primary,
    borderRadius: 3,
  },
  statsGrid: {
    flexDirection: 'row',
    marginTop: spacing.md,
    gap: spacing.sm,
  },
  statItem: {
    flex: 1,
    alignItems: 'center',
  },
  statValue: {
    ...createTypography(colors).bodyLarge,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
});
}
