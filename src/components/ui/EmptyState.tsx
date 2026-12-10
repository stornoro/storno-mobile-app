import React from 'react';
import { View, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Icon } from './Icon';
import { Button } from './Button';
import { ThemedText } from './ThemedText';
import { spacing } from '../../theme';
import { useTheme } from '../../hooks/useTheme';

interface Props {
  icon?: keyof typeof Ionicons.glyphMap;
  title: string;
  description?: string;
  subtitle?: string;
  /** Custom action under the text. Wins over actionLabel. */
  action?: React.ReactNode;
  /** Shorthand for a single secondary button under the text. */
  actionLabel?: string;
  onAction?: () => void;
}

export function EmptyState({ icon = 'folder-open-outline', title, description, subtitle, action, actionLabel, onAction }: Props) {
  const { colors, commonStyles } = useTheme();
  const button = action ?? (actionLabel && onAction ? (
    <Button title={actionLabel} variant="secondary" onPress={onAction} />
  ) : null);
  return (
    <View style={[commonStyles.center, styles.container]}>
      <Icon name={icon} size={56} color={colors.textTertiary} />
      <ThemedText variant="sectionTitle" color="secondary" style={styles.title}>{title}</ThemedText>
      {description ? <ThemedText variant="secondary" style={styles.desc}>{description}</ThemedText> : null}
      {subtitle ? <ThemedText variant="footnote" style={styles.subtitle}>{subtitle}</ThemedText> : null}
      {button ? <View style={styles.action}>{button}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { paddingVertical: spacing.xl * 2 },
  title: { marginTop: spacing.md, textAlign: 'center', paddingHorizontal: spacing.xl },
  desc: { marginTop: spacing.xs, textAlign: 'center', paddingHorizontal: spacing.xl },
  subtitle: { marginTop: spacing.sm, textAlign: 'center', paddingHorizontal: spacing.xl },
  action: { marginTop: spacing.mdl, alignSelf: 'stretch', paddingHorizontal: spacing.xl },
});
