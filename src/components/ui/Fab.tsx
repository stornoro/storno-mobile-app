import React from 'react';
import { Pressable, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Icon } from './Icon';
import { shadows, spacing } from '../../theme';
import { useTheme } from '../../hooks/useTheme';

export interface FabProps {
  onPress: () => void;
  accessibilityLabel: string;
  icon?: keyof typeof Ionicons.glyphMap;
  disabled?: boolean;
  /** Extra distance above the bottom edge, for screens with a tab bar or action bar. */
  bottomOffset?: number;
  style?: StyleProp<ViewStyle>;
}

export function Fab({ onPress, accessibilityLabel, icon = 'add', disabled, bottomOffset = 0, style }: FabProps) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled: !!disabled }}
      style={({ pressed }) => [
        styles.fab,
        shadows.raised,
        { backgroundColor: colors.primary, bottom: spacing.lg + bottomOffset },
        { opacity: disabled ? 0.45 : pressed ? 0.85 : 1 },
        style,
      ]}
    >
      <Icon name={icon} size={26} color={colors.onPrimary} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  fab: {
    position: 'absolute',
    right: spacing.lg,
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
