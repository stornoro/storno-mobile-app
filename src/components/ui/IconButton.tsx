import React from 'react';
import { Platform, Pressable, StyleSheet, Text, View, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Icon } from './Icon';
import { hitSlop } from '../../theme';
import { useTheme } from '../../hooks/useTheme';

/**
 * `header` is for the native stack header. From iOS 26 the system draws its own glass
 * circle around every header item, so the button is only a glyph in the primary colour;
 * a filled circle inside that glass reads as a ring. Elsewhere it equals `primary`.
 */
export type IconButtonVariant = 'plain' | 'filled' | 'primary' | 'header';

/** True where the system wraps header items in its own glass background. */
export const HEADER_HAS_GLASS = Platform.OS === 'ios' && parseInt(String(Platform.Version), 10) >= 26;

export interface IconButtonProps extends Omit<PressableProps, 'style' | 'children'> {
  icon: keyof typeof Ionicons.glyphMap;
  accessibilityLabel: string;
  variant?: IconButtonVariant;
  size?: 36 | 44;
  /** Count shown in a small bubble. Zero or undefined hides it. */
  badge?: number;
  /** Overrides the glyph colour, for controls drawn over a photo or camera feed. */
  color?: string;
  style?: StyleProp<ViewStyle>;
}

export function IconButton({
  icon,
  accessibilityLabel,
  variant: variantProp = 'plain',
  size: sizeProp = 44,
  badge,
  color,
  disabled,
  style,
  accessibilityState,
  ...rest
}: IconButtonProps) {
  const { colors } = useTheme();
  // Header items always get a 44pt target: the glass circle the system draws grows with it, and
  // without glass the filled circle matches the one `ScreenHeader` pages use.
  const size = variantProp === 'header' ? 44 : sizeProp;
  const glassHeader = variantProp === 'header' && HEADER_HAS_GLASS;
  const variant = variantProp === 'header' ? (glassHeader ? 'plain' : 'primary') : variantProp;
  const bg = variant === 'filled' ? colors.surface : variant === 'primary' ? colors.primary : 'transparent';
  const fg = color ?? (glassHeader ? colors.primaryText : variant === 'primary' ? colors.onPrimary : colors.text);
  const showBadge = !!badge && badge > 0;

  return (
    <Pressable
      {...rest}
      disabled={disabled}
      hitSlop={hitSlop(size)}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ ...accessibilityState, disabled: !!disabled }}
      style={({ pressed }) => [
        styles.base,
        { width: size, height: size, borderRadius: size / 2, backgroundColor: bg },
        { opacity: disabled ? 0.4 : pressed ? 0.6 : 1 },
        style,
      ]}
    >
      <Icon name={icon} size={glassHeader ? 24 : size === 44 ? 22 : 20} color={fg} />
      {showBadge && (
        <View style={[styles.badge, { backgroundColor: colors.error }]}>
          <Text style={[styles.badgeText, { color: colors.onError }]}>{badge > 99 ? '99+' : String(badge)}</Text>
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: { alignItems: 'center', justifyContent: 'center' },
  badge: {
    position: 'absolute',
    top: 0,
    right: 0,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    paddingHorizontal: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: { fontSize: 11, fontWeight: '700', fontVariant: ['tabular-nums'] },
});
