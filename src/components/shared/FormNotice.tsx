import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Icon } from '../ui/Icon';
import { ThemedText } from '../ui/ThemedText';
import { borderRadius, iconSizes, spacing } from '../../theme';
import { useTheme } from '../../hooks/useTheme';

export interface FormNoticeProps {
  tone: 'info' | 'warning' | 'error';
  text: string;
  /** Makes the notice tappable and adds a trailing arrow. */
  onPress?: () => void;
}

/** A tinted inline message between form sections (reverse charge, missing series, validation). */
export function FormNotice({ tone, text, onPress }: FormNoticeProps) {
  const { colors } = useTheme();
  const bg = tone === 'warning' ? colors.warningTint : tone === 'error' ? colors.errorTint : colors.infoTint;
  const fg = tone === 'warning' ? colors.onWarningTint : tone === 'error' ? colors.onErrorTint : colors.onInfoTint;
  const icon = tone === 'info' ? 'information-circle-outline' : 'alert-circle-outline';

  const content = (
    <>
      <Icon name={icon} size={iconSizes.md} color={fg} />
      <ThemedText variant="footnote" style={[styles.text, { color: fg }]}>
        {text}
      </ThemedText>
      {onPress ? <Icon name="chevron-forward" size={iconSizes.sm} color={fg} /> : null}
    </>
  );

  if (!onPress) {
    return <View style={[styles.box, { backgroundColor: bg }]}>{content}</View>;
  }
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={text}
      style={({ pressed }) => [styles.box, { backgroundColor: bg, opacity: pressed ? 0.75 : 1 }]}
    >
      {content}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  box: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: 44,
    padding: spacing.smd,
    borderRadius: borderRadius.group,
    marginTop: spacing.sm,
  },
  text: { flex: 1 },
});
