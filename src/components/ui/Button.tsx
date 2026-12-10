import React, { useMemo } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Icon } from './Icon';
import { borderRadius, controlHeights, hitSlop, iconSizes, spacing, type ThemeColors } from '../../theme';
import { useTheme } from '../../hooks/useTheme';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'destructive' | 'destructiveTinted';
export type ButtonSize = 'sm' | 'md' | 'lg';

export interface ButtonProps extends Omit<PressableProps, 'style' | 'children'> {
  title: string;
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: keyof typeof Ionicons.glyphMap;
  loading?: boolean;
  fullWidth?: boolean;
  /** Colours a ghost or secondary button as a destructive action without filling it. */
  tone?: 'default' | 'destructive';
  /** Overrides the label and icon colour, for a ghost button on a tinted surface. */
  foreground?: string;
  style?: StyleProp<ViewStyle>;
}

function palette(colors: ThemeColors, variant: ButtonVariant, tone: 'default' | 'destructive' = 'default') {
  switch (variant) {
    case 'secondary': return tone === 'destructive'
      ? { bg: colors.errorTint, fg: colors.onErrorTint }
      : { bg: colors.primaryTint, fg: colors.onPrimaryTint };
    case 'ghost': return { bg: 'transparent', fg: tone === 'destructive' ? colors.onErrorTint : colors.primaryText };
    case 'destructive': return { bg: colors.error, fg: colors.onError };
    case 'destructiveTinted': return { bg: colors.errorTint, fg: colors.onErrorTint };
    default: return { bg: colors.primary, fg: colors.onPrimary };
  }
}

export function Button({
  title,
  variant = 'primary',
  size = 'lg',
  icon,
  loading,
  disabled,
  fullWidth,
  tone,
  foreground,
  style,
  onPress,
  accessibilityLabel,
  accessibilityState,
  ...rest
}: ButtonProps) {
  const { colors, typography } = useTheme();
  const styles = useMemo(() => createStyles(), []);
  const { bg, fg: paletteFg } = palette(colors, variant, tone);
  const fg = foreground ?? paletteFg;
  const height = controlHeights[size];
  const inactive = !!disabled || !!loading;

  return (
    <Pressable
      {...rest}
      onPress={inactive ? undefined : onPress}
      disabled={inactive}
      hitSlop={hitSlop(height)}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? title}
      accessibilityState={{ ...accessibilityState, disabled: inactive, busy: !!loading }}
      style={({ pressed }) => [
        styles.base,
        {
          height,
          backgroundColor: bg,
          borderRadius: size === 'lg' ? borderRadius.group : borderRadius.input,
          paddingHorizontal: size === 'sm' ? spacing.md : spacing.mdl,
          opacity: disabled ? 0.45 : pressed ? 0.75 : 1,
        },
        fullWidth && styles.full,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator size="small" color={fg} />
      ) : icon ? (
        <Icon name={icon} size={size === 'sm' ? iconSizes.sm : iconSizes.md} color={fg} />
      ) : null}
      <Text style={[size === 'sm' ? typography.bodyMedium : typography.buttonLabel, styles.label, { color: fg }]} numberOfLines={1}>
        {title}
      </Text>
    </Pressable>
  );
}

function createStyles() {
  return StyleSheet.create({
    base: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: spacing.sm,
    },
    full: { alignSelf: 'stretch' },
    label: { fontWeight: '600' },
  });
}
