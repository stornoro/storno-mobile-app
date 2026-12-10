export type ThemeColors = {
  [K in keyof typeof colors]: string;
};

export const colors = {
  primary: '#1e40af',
  primaryLight: '#3b82f6',
  primaryDark: '#1e3a8a',

  success: '#16a34a',
  successLight: '#22c55e',

  warning: '#d97706',
  warningLight: '#f59e0b',

  error: '#dc2626',
  errorLight: '#ef4444',

  info: '#0284c7',
  infoLight: '#38bdf8',

  background: '#f8fafc',
  surface: '#ffffff',
  surfaceVariant: '#f1f5f9',

  text: '#0f172a',
  textSecondary: '#64748b',
  textTertiary: '#94a3b8',
  textPlaceholder: '#94a3b8',

  border: '#e2e8f0',
  borderLight: '#f1f5f9',

  incoming: '#3b82f6',
  outgoing: '#22c55e',

  // Component layer. Every on* colour reaches 4.5:1 on the colour it sits on.
  onPrimary: '#ffffff',
  onError: '#ffffff',
  primaryTint: '#dbe4fb',
  onPrimaryTint: '#1e3a8a',
  primaryText: '#1e40af',
  groupedBackground: '#f2f2f7',
  onGroupedSecondary: '#5b6472',
  separator: '#e5e7eb',
  successTint: '#dcfce7',
  onSuccessTint: '#166534',
  warningTint: '#fef3c7',
  onWarningTint: '#92400e',
  errorTint: '#fee2e2',
  onErrorTint: '#991b1b',
  infoTint: '#e0f2fe',
  onInfoTint: '#075985',
} as const;

export const darkColors: ThemeColors = {
  primary: '#3b82f6',
  primaryLight: '#60a5fa',
  primaryDark: '#2563eb',

  success: '#22c55e',
  successLight: '#4ade80',

  warning: '#f59e0b',
  warningLight: '#fbbf24',

  error: '#ef4444',
  errorLight: '#f87171',

  info: '#38bdf8',
  infoLight: '#7dd3fc',

  background: '#0f172a',
  surface: '#1e293b',
  surfaceVariant: '#283548',

  text: '#f1f5f9',
  textSecondary: '#94a3b8',
  textTertiary: '#64748b',
  textPlaceholder: '#94a3b8',

  border: '#334155',
  borderLight: '#1e293b',

  incoming: '#60a5fa',
  outgoing: '#4ade80',

  onPrimary: '#0b1220',
  onError: '#0b1220',
  primaryTint: '#1e3a6e',
  onPrimaryTint: '#bfdbfe',
  primaryText: '#60a5fa',
  groupedBackground: '#0b1120',
  onGroupedSecondary: '#94a3b8',
  separator: '#2f3b4f',
  successTint: '#14532d',
  onSuccessTint: '#bbf7d0',
  warningTint: '#78350f',
  onWarningTint: '#fde68a',
  errorTint: '#7f1d1d',
  onErrorTint: '#fecaca',
  infoTint: '#0c4a6e',
  onInfoTint: '#bae6fd',
};
