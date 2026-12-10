import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Icon } from '../ui/Icon';
import { ThemedText, type TextColor } from '../ui/ThemedText';
import { useTheme } from '../../hooks/useTheme';
import { borderRadius, spacing } from '../../theme';

export type MetricTone = 'success' | 'error' | 'warning' | 'info' | 'primary';

interface Props {
  icon: keyof typeof Ionicons.glyphMap;
  tone: MetricTone;
  label: string;
  /** Already formatted amount. */
  value?: string;
  valueColor?: TextColor;
  onPress?: () => void;
  children?: React.ReactNode;
}

/** A single figure on a surface: tinted icon tile, caption, tabular amount and optional extra content below. */
export function MetricCard({ icon, tone, label, value, valueColor, onPress, children }: Props) {
  const { colors } = useTheme();
  const tile = {
    success: [colors.successTint, colors.onSuccessTint],
    error: [colors.errorTint, colors.onErrorTint],
    warning: [colors.warningTint, colors.onWarningTint],
    info: [colors.infoTint, colors.onInfoTint],
    primary: [colors.primaryTint, colors.onPrimaryTint],
  }[tone];

  const body = (
    <>
      <View style={[styles.tile, { backgroundColor: tile[0] }]}>
        <Icon name={icon} size={20} color={tile[1]} />
      </View>
      <View style={styles.text}>
        <ThemedText variant="footnote">{label}</ThemedText>
        {value ? (
          <ThemedText variant="title" tabular color={valueColor} numberOfLines={1}>
            {value}
          </ThemedText>
        ) : null}
        {children}
      </View>
    </>
  );

  const base = [styles.card, { backgroundColor: colors.surface }];
  if (!onPress) return <View style={base}>{body}</View>;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={value ? `${label}: ${value}` : label}
      style={({ pressed }) => [...base, pressed && { backgroundColor: colors.surfaceVariant }]}
    >
      {body}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginHorizontal: spacing.md,
    marginBottom: spacing.sm,
    padding: spacing.md,
    borderRadius: borderRadius.group,
  },
  tile: { width: 40, height: 40, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  text: { flex: 1, minWidth: 0, gap: 2 },
});
