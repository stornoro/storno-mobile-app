import { useMemo } from 'react';
import { useColorScheme } from 'react-native';
import { colors, darkColors, type ThemeColors } from '../theme/colors';
import { spacing, borderRadius, createTypography, createCommonStyles } from '../theme';
import { ensureContrast, mixHex, readableOn } from '../theme/contrast';
import { useSettingsStore } from '../stores/settingsStore';
import { useWhiteLabel } from './useWhiteLabel';

// Mix a hex color toward white or black by `amount` (0..1) in sRGB.
function mix(hex: string, toWhite: boolean, amount: number): string {
  const n = parseInt(hex.slice(1), 16);
  const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  const t = toWhite ? 255 : 0;
  const mc = (c: number) => Math.round(c + (t - c) * amount);
  return '#' + [mc(r), mc(g), mc(b)].map((c) => c.toString(16).padStart(2, '0')).join('');
}

export interface Theme {
  colors: ThemeColors;
  typography: ReturnType<typeof createTypography>;
  commonStyles: ReturnType<typeof createCommonStyles>;
  spacing: typeof spacing;
  borderRadius: typeof borderRadius;
  isDark: boolean;
}

export function useTheme(): Theme {
  const systemScheme = useColorScheme();
  const themePreference = useSettingsStore((s) => s.themePreference);

  const isDark =
    themePreference === 'dark' ? true :
    themePreference === 'light' ? false :
    systemScheme === 'dark';

  const { primaryColor } = useWhiteLabel();

  const themeColors = useMemo<ThemeColors>(() => {
    const base = isDark ? darkColors : colors;
    if (!primaryColor) return base;
    const primaryTint = isDark ? mixHex(base.surface, primaryColor, 0.35) : mixHex('#ffffff', primaryColor, 0.14);
    return {
      ...base,
      primary: primaryColor,
      primaryLight: mix(primaryColor, true, 0.25),
      primaryDark: mix(primaryColor, false, 0.2),
      onPrimary: readableOn(primaryColor),
      primaryTint,
      onPrimaryTint: ensureContrast(primaryColor, primaryTint),
      primaryText: ensureContrast(primaryColor, base.surface),
    };
  }, [isDark, primaryColor]);

  const typography = useMemo(() => createTypography(themeColors), [isDark, primaryColor]);
  const commonStyles = useMemo(() => createCommonStyles(themeColors), [isDark, primaryColor]);

  return {
    colors: themeColors,
    typography,
    commonStyles,
    spacing,
    borderRadius,
    isDark,
  };
}
