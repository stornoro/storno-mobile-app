import React from 'react';
import { Platform, ScrollView, StyleSheet, View } from 'react-native';
import { Stack } from 'expo-router';
import { IconButton } from '../ui/IconButton';
import { Fab } from '../ui/Fab';
import { Chip } from '../ui/Chip';
import { Button } from '../ui/Button';
import { ThemedText } from '../ui/ThemedText';
import { Section } from '../ui/Section';
import { ListRow } from '../ui/ListRow';
import { EmptyState } from '../ui/EmptyState';
import { spacing } from '../../theme';
import { useTheme } from '../../hooks/useTheme';
import { showActionSheet } from '../../utils/feedback';

export interface RowMenuAction {
  key: string;
  title: string;
  destructive?: boolean;
  onSelect: () => void;
}

/** Long-press handler that opens an action sheet, or undefined when there is nothing to offer. */
export function rowMenu(actions: RowMenuAction[]): (() => void) | undefined {
  if (actions.length === 0) return undefined;
  return () =>
    showActionSheet({
      actions: actions.map((a) => ({ label: a.title, onPress: a.onSelect, destructive: a.destructive })),
    });
}

/**
 * Bottom padding of a tab-root list so the last row clears the tab bar. Swap the body
 * for the shared tab bar inset hook once it exists.
 */
export function useListBottomInset(): number {
  return 112;
}

/** Distance floating controls (Fab, bulk bar) sit above the screen bottom, beyond their own margin. */
export function useListFloatingOffset(): number {
  return 0;
}

/** Primary plus for a custom `ScreenHeader` on iOS. Android uses `AndroidFab`. */
export function headerAddAction(visible: boolean, onPress: () => void, label: string): React.ReactNode {
  if (!visible || Platform.OS !== 'ios') return null;
  return <IconButton icon="add" variant="primary" accessibilityLabel={label} onPress={onPress} />;
}

/** Floating button, Android only. */
export function AndroidFab({
  visible,
  onPress,
  label,
  bottomOffset = 0,
}: {
  visible: boolean;
  onPress: () => void;
  label: string;
  bottomOffset?: number;
}) {
  if (!visible || Platform.OS !== 'android') return null;
  return <Fab onPress={onPress} accessibilityLabel={label} bottomOffset={bottomOffset} />;
}

/**
 * Create action for a screen that keeps the native stack header: a plus in the header on
 * iOS, the shared floating button on Android.
 */
export function NativeHeaderAdd({
  visible,
  onPress,
  label,
  bottomOffset = 0,
}: {
  visible: boolean;
  onPress: () => void;
  label: string;
  bottomOffset?: number;
}) {
  if (!visible) return null;
  if (Platform.OS === 'ios') {
    return (
      <Stack.Screen
        options={{
          headerRight: () => <IconButton icon="add" variant="header" size={36} accessibilityLabel={label} onPress={onPress} />,
        }}
      />
    );
  }
  return <Fab onPress={onPress} accessibilityLabel={label} bottomOffset={bottomOffset} />;
}

export interface ChipRowItem<T extends string = string> {
  key: T;
  label: string;
}

/** Horizontal row of single-choice chips. */
export function ChipRow<T extends string>({
  items,
  value,
  onChange,
  leading,
}: {
  items: ChipRowItem<T>[];
  value: T;
  onChange: (key: T) => void;
  leading?: React.ReactNode;
}) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={styles.chipScroll}
      contentContainerStyle={styles.chipStrip}
    >
      {leading}
      {items.map((it) => (
        <Chip key={it.key} label={it.label} selected={value === it.key} onPress={() => onChange(it.key)} />
      ))}
    </ScrollView>
  );
}

/** Empty or filtered-empty state with its action. */
export function ListEmpty({
  icon,
  title,
  description,
  actionLabel,
  onAction,
  actionIcon,
  children,
}: {
  icon: React.ComponentProps<typeof EmptyState>['icon'];
  title: string;
  description?: string;
  actionLabel?: string;
  onAction?: () => void;
  actionIcon?: React.ComponentProps<typeof Button>['icon'];
  children?: React.ReactNode;
}) {
  return (
    <View>
      <EmptyState
        icon={icon}
        title={title}
        description={description}
        action={actionLabel && onAction ? <Button title={actionLabel} icon={actionIcon} onPress={onAction} /> : undefined}
      />
      {children}
    </View>
  );
}

/** Numbered how-to rows shown under a first-use empty state. */
export function EmptySteps({ steps }: { steps: string[] }) {
  const { colors } = useTheme();
  return (
    <Section style={styles.steps}>
      {steps.map((text, i) => (
        <ListRow
          key={text}
          title={text}
          leading={
            <View style={[styles.stepBadge, { backgroundColor: colors.primaryTint }]}>
              <ThemedText variant="footnote" tabular style={{ color: colors.onPrimaryTint }}>
                {String(i + 1)}
              </ThemedText>
            </View>
          }
        />
      ))}
    </Section>
  );
}

const styles = StyleSheet.create({
  chipScroll: { flexGrow: 0, flexShrink: 0 },
  chipStrip: { paddingHorizontal: spacing.md, paddingVertical: spacing.sm, gap: spacing.sm, alignItems: 'center' },
  steps: { marginHorizontal: spacing.md, marginTop: spacing.md },
  stepBadge: { width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
});
