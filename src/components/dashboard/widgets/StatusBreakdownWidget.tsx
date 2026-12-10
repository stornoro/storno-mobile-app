import React, { useMemo } from 'react';
import { View, Text, ScrollView, StyleSheet } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useTheme } from '../../../hooks/useTheme';
import { spacing, type ThemeColors } from '../../../theme';
import { DocumentStatusColor } from '../../../types/enums';
import { Chip } from '../../ui/Chip';

interface Props {
  byStatus: Record<string, number>;
  onStatusPress?: (status: string) => void;
}

export function StatusBreakdownWidget({ byStatus, onStatusPress }: Props) {
  const { colors, typography, commonStyles } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { t } = useTranslation();

  if (!byStatus || Object.keys(byStatus).length === 0) return null;

  return (
    <View style={[commonStyles.card, styles.container]}>
      <Text style={[typography.rowTitle, styles.title]}>{t('dashboard.widgets.status-breakdown-chart.name')}</Text>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.chips}
      >
        {Object.entries(byStatus).map(([status, count]) => {
          const color = (DocumentStatusColor as Record<string, string>)[status] ?? colors.textTertiary;
          const label = t(`documentStatus.${status}` as any, { defaultValue: status });
          return (
            <Chip
              key={status}
              label={`${label} ${count}`}
              dotColor={color}
              onPress={() => onStatusPress?.(status)}
            />
          );
        })}
      </ScrollView>
    </View>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    container: {
      paddingHorizontal: 0,
      overflow: 'hidden',
    },
    title: {
      marginBottom: spacing.sm,
      paddingHorizontal: spacing.md,
    },
    chips: {
      paddingHorizontal: spacing.md,
      paddingBottom: spacing.xs,
      gap: spacing.sm,
    },
  });
}
