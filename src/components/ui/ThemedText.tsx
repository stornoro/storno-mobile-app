import React from 'react';
import { Text, type TextProps, type TextStyle, type StyleProp } from 'react-native';
import { useTheme } from '../../hooks/useTheme';
import type { ThemeColors } from '../../theme';

export type TextVariant = keyof ReturnType<typeof useTheme>['typography'];
export type TextColor = 'default' | 'secondary' | 'tertiary' | 'primary' | 'success' | 'warning' | 'error';

export interface ThemedTextProps extends TextProps {
  variant?: TextVariant;
  /** Overrides the variant colour. Status colours use the dark on-tint shades so they stay readable on surfaces. */
  color?: TextColor;
  /** Fixed-width numerals, for money and counters. */
  tabular?: boolean;
}

export function textColor(colors: ThemeColors, color: TextColor): string {
  switch (color) {
    case 'secondary': return colors.textSecondary;
    case 'tertiary': return colors.textTertiary;
    case 'primary': return colors.primaryText;
    case 'success': return colors.onSuccessTint;
    case 'warning': return colors.onWarningTint;
    case 'error': return colors.onErrorTint;
    default: return colors.text;
  }
}

export function ThemedText({ variant = 'body', color, tabular, style, ...rest }: ThemedTextProps) {
  const { colors, typography } = useTheme();
  const merged: StyleProp<TextStyle> = [
    typography[variant],
    color ? { color: textColor(colors, color) } : null,
    tabular ? { fontVariant: ['tabular-nums'] } : null,
    style,
  ];
  return <Text {...rest} style={merged} />;
}
