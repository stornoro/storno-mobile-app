import React from 'react';
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { borderRadius, controlHeights, shadows } from '../../theme';
import { useTheme } from '../../hooks/useTheme';

export interface SegmentOption<T extends string = string> {
  value: T;
  label: string;
}

export interface SegmentedControlProps<T extends string = string> {
  options: SegmentOption<T>[];
  value: T;
  onChange: (value: T) => void;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
}

export function SegmentedControl<T extends string = string>({
  options,
  value,
  onChange,
  accessibilityLabel,
  style,
}: SegmentedControlProps<T>) {
  const { colors, isDark } = useTheme();
  const track = isDark ? colors.background : '#e3e4ea';
  const selectedBg = isDark ? colors.surfaceVariant : colors.surface;

  return (
    <View
      accessibilityRole="tablist"
      accessibilityLabel={accessibilityLabel}
      style={[styles.track, { backgroundColor: track }, style]}
    >
      {options.map((o) => {
        const selected = o.value === value;
        return (
          <Pressable
            key={o.value}
            onPress={() => {
              if (!selected) onChange(o.value);
            }}
            hitSlop={{ top: 4, bottom: 4 }}
            accessibilityRole="tab"
            accessibilityLabel={o.label}
            accessibilityState={{ selected }}
            style={({ pressed }) => [
              styles.segment,
              selected && [{ backgroundColor: selectedBg }, shadows.card],
              !selected && pressed && { opacity: 0.6 },
            ]}
          >
            <Text
              numberOfLines={1}
              style={[styles.label, { color: colors.text, fontWeight: selected ? '600' : '500' }]}
            >
              {o.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    flexDirection: 'row',
    height: controlHeights.sm,
    padding: 2,
    gap: 2,
    borderRadius: borderRadius.md,
  },
  // Each segment keeps the width of its label and shares the free space, so a label is never cut.
  segment: {
    flexGrow: 1,
    flexShrink: 0,
    flexBasis: 'auto',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 8,
    paddingHorizontal: 8,
  },
  label: { fontSize: 13 },
});
