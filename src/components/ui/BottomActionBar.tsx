import React from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { KeyboardStickyView } from 'react-native-keyboard-controller';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { spacing } from '../../theme';
import { useTheme } from '../../hooks/useTheme';

export interface BottomActionBarProps {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  /** Moves the bar up with the keyboard so the primary action stays visible while typing. */
  followKeyboard?: boolean;
}

export function BottomActionBar({ children, style, followKeyboard }: BottomActionBarProps) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const bottomPadding = Math.max(insets.bottom, spacing.smd);
  const bar = (
    <View
      style={[
        styles.bar,
        {
          backgroundColor: colors.surface,
          borderTopColor: colors.separator,
          paddingBottom: bottomPadding,
        },
        style,
      ]}
    >
      {children}
    </View>
  );

  if (!followKeyboard) return bar;

  // With the keyboard open the home indicator padding is hidden behind it, so drop it.
  return <KeyboardStickyView offset={{ closed: 0, opened: bottomPadding - spacing.smd }}>{bar}</KeyboardStickyView>;
}

const styles = StyleSheet.create({
  bar: {
    paddingHorizontal: spacing.md,
    paddingTop: spacing.smd,
    borderTopWidth: StyleSheet.hairlineWidth,
    gap: spacing.sm,
  },
});
