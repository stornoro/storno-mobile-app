import React from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { Icon } from './Icon';
import { iconSizes, spacing } from '../../theme';
import { useTheme } from '../../hooks/useTheme';
import { ThemedText } from './ThemedText';

export interface ListRowProps {
  title: string;
  /** A string, or a node such as `DocSubtitle` when the line needs its own shrink rules. */
  subtitle?: React.ReactNode;
  leading?: React.ReactNode;
  trailing?: React.ReactNode;
  /** Secondary text at the right edge, before the chevron. */
  value?: string;
  chevron?: boolean;
  /** Lines the title may use before it is cut. Default 2. */
  titleLines?: number;
  /** Lines the subtitle may use before it is cut. Default 2. */
  subtitleLines?: number;
  destructive?: boolean;
  disabled?: boolean;
  onPress?: () => void;
  accessibilityLabel?: string;
  accessibilityHint?: string;
  style?: StyleProp<ViewStyle>;
}

export function ListRow({
  title,
  subtitle,
  leading,
  trailing,
  value,
  chevron,
  titleLines,
  subtitleLines = 2,
  destructive,
  disabled,
  onPress,
  accessibilityLabel,
  accessibilityHint,
  style,
}: ListRowProps) {
  const { colors } = useTheme();

  const content = (
    <>
      {leading ? <View style={styles.leading}>{leading}</View> : null}
      <View style={styles.text}>
        <ThemedText variant="rowTitle" color={destructive ? 'error' : undefined} numberOfLines={titleLines ?? 2}>
          {title}
        </ThemedText>
        {subtitle ? (
          typeof subtitle === 'string' ? (
            <ThemedText variant="footnote" numberOfLines={subtitleLines}>
              {subtitle}
            </ThemedText>
          ) : (
            subtitle
          )
        ) : null}
      </View>
      {value ? (
        <ThemedText variant="secondary" tabular numberOfLines={2} style={styles.value}>
          {value}
        </ThemedText>
      ) : null}
      {trailing}
      {chevron ? <Icon name="chevron-forward" size={iconSizes.sm} color={colors.textTertiary} /> : null}
    </>
  );

  const minHeight = subtitle ? 60 : 44;

  if (!onPress) {
    return <View style={[styles.row, { minHeight }, style]}>{content}</View>;
  }

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: !!disabled }}
      style={({ pressed }) => [
        styles.row,
        { minHeight },
        pressed && { backgroundColor: colors.surfaceVariant },
        disabled && { opacity: 0.45 },
        style,
      ]}
    >
      {content}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    gap: spacing.smd,
  },
  leading: { alignItems: 'center', justifyContent: 'center' },
  text: { flex: 1, minWidth: 0 },
  value: { flexShrink: 1, maxWidth: '50%', textAlign: 'right' },
});
