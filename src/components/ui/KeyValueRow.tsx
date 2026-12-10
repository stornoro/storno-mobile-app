import React from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { spacing } from '../../theme';
import { ThemedText, type TextColor } from './ThemedText';

export interface KeyValueRowProps {
  label: string;
  value: string;
  tabular?: boolean;
  strong?: boolean;
  /** Colours the value, for status text. */
  valueColor?: TextColor;
  style?: StyleProp<ViewStyle>;
}

export function KeyValueRow({ label, value, tabular, strong, valueColor, style }: KeyValueRowProps) {
  return (
    <View style={[styles.row, style]}>
      <ThemedText variant="secondary" style={styles.label}>
        {label}
      </ThemedText>
      <ThemedText
        variant="bodyLarge"
        tabular={tabular}
        color={valueColor}
        style={[styles.value, strong && styles.strong]}
      >
        {value}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    minHeight: 44,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.smd,
    gap: spacing.md,
  },
  label: { flexShrink: 0, maxWidth: '45%' },
  value: { flex: 1, textAlign: 'right' },
  strong: { fontWeight: '600' },
});
