import React from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { spacing } from '../../theme';
import { useTheme } from '../../hooks/useTheme';
import { IconButton } from './IconButton';
import { ThemedText } from './ThemedText';

export interface ScreenHeaderProps {
  title: string;
  subtitle?: string;
  /** Shows a back button when set. */
  onBack?: () => void;
  backLabel?: string;
  /** Right-side actions, usually IconButtons. */
  actions?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}

export function ScreenHeader({ title, subtitle, onBack, backLabel = 'Back', actions, style }: ScreenHeaderProps) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.container, { paddingTop: insets.top + spacing.sm, backgroundColor: colors.groupedBackground }, style]}>
      <View style={styles.bar}>
        {onBack ? <IconButton icon="chevron-back" accessibilityLabel={backLabel} onPress={onBack} /> : <View />}
        {actions ? <View style={styles.actions}>{actions}</View> : null}
      </View>
      <ThemedText variant="largeTitle" accessibilityRole="header" numberOfLines={1} style={styles.title}>
        {title}
      </ThemedText>
      {subtitle ? (
        <ThemedText variant="secondary" tabular style={[styles.subtitle, { color: colors.onGroupedSecondary }]}>
          {subtitle}
        </ThemedText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { paddingHorizontal: spacing.md, paddingBottom: spacing.sm },
  bar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 44 },
  actions: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  title: { marginTop: spacing.sm },
  subtitle: { marginTop: 2 },
});
