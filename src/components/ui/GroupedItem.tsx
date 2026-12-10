import React from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { borderRadius, spacing } from '../../theme';
import { useTheme } from '../../hooks/useTheme';

export interface GroupedItemProps {
  /** Position in the list, so the first and last rows round and the others get a hairline. */
  index: number;
  count: number;
  onPress?: () => void;
  accessibilityLabel?: string;
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}

/** One row of a long virtualized list, drawn like a row of a grouped Section. */
export function GroupedItem({ index, count, onPress, accessibilityLabel, children, style }: GroupedItemProps) {
  const { colors } = useTheme();
  const first = index === 0;
  const last = index === count - 1;

  return (
    <View
      style={[
        styles.shell,
        { backgroundColor: colors.surface },
        first && styles.first,
        last && styles.last,
      ]}
    >
      {!first ? <View style={[styles.separator, { backgroundColor: colors.separator }]} /> : null}
      <Pressable
        onPress={onPress}
        disabled={!onPress}
        accessibilityRole={onPress ? 'button' : undefined}
        accessibilityLabel={accessibilityLabel}
        style={({ pressed }) => [
          styles.row,
          pressed && !!onPress && { backgroundColor: colors.surfaceVariant },
          style,
        ]}
      >
        {children}
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  shell: { overflow: 'hidden' },
  first: { borderTopLeftRadius: borderRadius.group, borderTopRightRadius: borderRadius.group },
  last: { borderBottomLeftRadius: borderRadius.group, borderBottomRightRadius: borderRadius.group },
  separator: { height: StyleSheet.hairlineWidth, marginLeft: spacing.md },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 60,
    paddingLeft: spacing.md,
    paddingRight: spacing.sm,
    paddingVertical: spacing.sm,
    gap: spacing.smd,
  },
});
