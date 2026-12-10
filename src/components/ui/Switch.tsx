import React from 'react';
import { Switch as RNSwitch, type SwitchProps } from 'react-native';
import { useTheme } from '../../hooks/useTheme';

/**
 * Themed switch. The off track gets a colour that stays visible on a surface in both modes
 * (a bare white knob on a track close to the card colour reads as nothing), and the iOS
 * background colour matches it so a disabled or animating switch does not flash white.
 */
export function Switch({ trackColor, ...rest }: SwitchProps) {
  const { colors, isDark } = useTheme();
  const off = isDark ? colors.textTertiary : colors.border;
  return (
    <RNSwitch
      {...rest}
      trackColor={{ true: colors.primary, ...trackColor, false: off }}
      ios_backgroundColor={off}
    />
  );
}
