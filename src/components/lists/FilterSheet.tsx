import React from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button } from '../ui/Button';
import { ThemedText } from '../ui/ThemedText';
import { borderRadius, spacing } from '../../theme';
import { useTheme } from '../../hooks/useTheme';

export interface FilterSheetProps {
  visible: boolean;
  onClose: () => void;
  title: string;
  doneLabel: string;
  resetLabel?: string;
  onReset?: () => void;
  children: React.ReactNode;
}

/** Bottom sheet that holds the filter controls of a list. */
export function FilterSheet({ visible, onClose, title, doneLabel, resetLabel, onReset, children }: FilterSheetProps) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.root}>
        <Pressable style={styles.backdrop} onPress={onClose} accessibilityRole="button" accessibilityLabel={doneLabel} />
        <View style={[styles.sheet, { backgroundColor: colors.groupedBackground, paddingBottom: insets.bottom + spacing.md }]}>
          <View style={styles.header}>
            <ThemedText variant="sectionTitle" accessibilityRole="header">
              {title}
            </ThemedText>
            {onReset && resetLabel ? <Button title={resetLabel} variant="ghost" size="sm" onPress={onReset} /> : null}
          </View>
          <ScrollView bounces={false} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.body}>
            {children}
          </ScrollView>
          <Button title={doneLabel} onPress={onClose} fullWidth style={styles.done} />
        </View>
      </View>
    </Modal>
  );
}

/** Titled block inside the sheet. */
export function FilterGroup({ title, children }: { title: string; children: React.ReactNode }) {
  const { colors } = useTheme();
  return (
    <View style={styles.group}>
      <ThemedText variant="groupLabel" style={{ color: colors.onGroupedSecondary }}>
        {title}
      </ThemedText>
      <View style={styles.wrap}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, justifyContent: 'flex-end' },
  backdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.35)' },
  sheet: {
    borderTopLeftRadius: borderRadius.xl,
    borderTopRightRadius: borderRadius.xl,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.md,
    maxHeight: '85%',
  },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: spacing.sm },
  body: { paddingBottom: spacing.md, gap: spacing.mdl },
  group: { gap: spacing.sm },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  done: { marginTop: spacing.sm },
});
