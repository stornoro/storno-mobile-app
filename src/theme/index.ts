import { StyleSheet } from 'react-native';
import { colors, type ThemeColors } from './colors';

export { colors };
export type { ThemeColors };

export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  /** 12, recurs between sm and md. */
  smd: 12,
  /** 20, recurs between md and lg. */
  mdl: 20,
} as const;

export const borderRadius = {
  sm: 6,
  md: 10,
  lg: 16,
  xl: 24,
  full: 9999,
  /** Text fields. */
  input: 12,
  /** Grouped sections and primary buttons. */
  group: 14,
} as const;

export const shadows = {
  card: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 3,
    elevation: 1,
  },
  raised: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.18,
    shadowRadius: 8,
    elevation: 6,
  },
  overlay: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.25,
    shadowRadius: 24,
    elevation: 12,
  },
} as const;

export const controlHeights = {
  sm: 36,
  md: 44,
  lg: 48,
  xl: 52,
} as const;

export const iconSizes = {
  sm: 16,
  md: 20,
  lg: 24,
} as const;

export const MIN_TOUCH_TARGET = 44;

/** Slop that grows a control of `size` points to the minimum touch target on every side. */
export function hitSlop(size: number, target: number = MIN_TOUCH_TARGET) {
  const inset = Math.max(0, Math.ceil((target - size) / 2));
  return { top: inset, bottom: inset, left: inset, right: inset };
}

export function createTypography(c: ThemeColors) {
  return StyleSheet.create({
    h1: { fontSize: 28, fontWeight: '700', color: c.text },
    h2: { fontSize: 22, fontWeight: '600', color: c.text },
    h3: { fontSize: 18, fontWeight: '600', color: c.text },
    body: { fontSize: 15, color: c.text },
    bodySmall: { fontSize: 13, color: c.textSecondary },
    caption: { fontSize: 11, color: c.textTertiary },
    label: { fontSize: 13, fontWeight: '500', color: c.textSecondary },
    money: { fontSize: 17, fontWeight: '600', color: c.text, fontVariant: ['tabular-nums'] },
    moneyLarge: { fontSize: 24, fontWeight: '700', color: c.text, fontVariant: ['tabular-nums'] },
    largeTitle: { fontSize: 34, lineHeight: 41, fontWeight: '700', letterSpacing: -0.4, color: c.text },
    title: { fontSize: 22, lineHeight: 28, fontWeight: '700', color: c.text },
    sectionTitle: { fontSize: 20, lineHeight: 25, fontWeight: '700', color: c.text },
    bodyLarge: { fontSize: 17, lineHeight: 22, color: c.text },
    rowTitle: { fontSize: 16, lineHeight: 21, fontWeight: '600', color: c.text },
    bodyMedium: { fontSize: 14, lineHeight: 19, color: c.text },
    secondary: { fontSize: 15, lineHeight: 20, color: c.textSecondary },
    footnote: { fontSize: 13, lineHeight: 18, color: c.textSecondary },
    groupLabel: {
      fontSize: 13,
      lineHeight: 18,
      fontWeight: '600',
      letterSpacing: 0.4,
      textTransform: 'uppercase',
      color: c.textSecondary,
    },
    buttonLabel: { fontSize: 16, lineHeight: 21, fontWeight: '600', color: c.text },
    tabLabel: { fontSize: 11, lineHeight: 13, fontWeight: '600', color: c.textSecondary },
  });
}

export function createCommonStyles(c: ThemeColors) {
  return StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor: c.groupedBackground,
    },
    card: {
      backgroundColor: c.surface,
      borderRadius: borderRadius.group,
      padding: spacing.md,
      marginHorizontal: spacing.md,
      marginBottom: spacing.sm,
    },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
    },
    rowBetween: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    center: {
      flex: 1,
      justifyContent: 'center',
      alignItems: 'center',
    },
    screenPadding: {
      paddingHorizontal: spacing.md,
      paddingTop: spacing.md,
    },
  });
}

export const typography = createTypography(colors);
export const commonStyles = createCommonStyles(colors);
