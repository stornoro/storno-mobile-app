import React from 'react';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Icon } from './Icon';
import { spacing, type ThemeColors } from '../../theme';
import { useTheme } from '../../hooks/useTheme';

export type StatusTone = 'success' | 'warning' | 'error' | 'info' | 'neutral';

export interface StatusPillProps {
  tone: StatusTone;
  label: string;
  icon?: keyof typeof Ionicons.glyphMap;
  style?: StyleProp<ViewStyle>;
}

function tonePalette(c: ThemeColors, tone: StatusTone) {
  switch (tone) {
    case 'success': return { bg: c.successTint, fg: c.onSuccessTint };
    case 'warning': return { bg: c.warningTint, fg: c.onWarningTint };
    case 'error': return { bg: c.errorTint, fg: c.onErrorTint };
    case 'info': return { bg: c.infoTint, fg: c.onInfoTint };
    default: return { bg: c.surfaceVariant, fg: c.onGroupedSecondary };
  }
}

export function StatusPill({ tone, label, icon, style }: StatusPillProps) {
  const { colors } = useTheme();
  const { bg, fg } = tonePalette(colors, tone);
  return (
    <View style={[styles.pill, { backgroundColor: bg }, style]} accessible accessibilityLabel={label}>
      {icon ? <Icon name={icon} size={12} color={fg} /> : null}
      <Text style={[styles.text, { color: fg }]} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    height: 26,
    borderRadius: 13,
    paddingHorizontal: spacing.smd,
    gap: 4,
  },
  text: { fontSize: 13, fontWeight: '600' },
});
