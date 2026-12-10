import React from 'react';
import { ActivityIndicator, Modal, Pressable, StyleSheet, View } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { ThemedText } from '../ui/ThemedText';
import { BottomActionBar } from '../ui/BottomActionBar';
import { borderRadius, spacing } from '../../theme';
import { useTheme } from '../../hooks/useTheme';

export interface FormSheetProps {
  visible: boolean;
  title: string;
  onClose: () => void;
  /** Label of the left action. Defaults to "Anuleaza". */
  closeLabel?: string;
  /** Right header action, used when the primary action is not in a footer. */
  actionLabel?: string;
  onAction?: () => void;
  actionDisabled?: boolean;
  actionLoading?: boolean;
  /** Content of a BottomActionBar that follows the keyboard. */
  footer?: React.ReactNode;
  /** Sizes the sheet to its content (up to 85% of the screen) instead of filling it. */
  compact?: boolean;
  /** Puts a gap between the children, for sheets that stack bare fields with labels. */
  spaced?: boolean;
  /** Renders the children without the keyboard aware scroll view (for lists that scroll themselves). */
  bare?: boolean;
  children: React.ReactNode;
}

/**
 * Bottom sheet shell shared by every create/edit modal: grabber, a header with the cancel action on
 * the left, the title centred and an optional action on the right, then a keyboard aware body.
 * The library's keyboard events reach React Native modals, so the body and the footer follow the keyboard here too.
 */
export function FormSheet({
  visible,
  title,
  onClose,
  closeLabel,
  actionLabel,
  onAction,
  actionDisabled,
  actionLoading,
  footer,
  compact,
  spaced,
  bare,
  children,
}: FormSheetProps) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const cancel = closeLabel ?? t('common.cancel');

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={onClose}
    >
      <View style={[styles.backdrop, compact && styles.backdropCompact]}>
        <Pressable style={compact ? styles.dismiss : undefined} onPress={onClose} accessibilityElementsHidden importantForAccessibility="no" />
        <View
          style={[
            styles.sheet,
            { backgroundColor: colors.groupedBackground },
            compact
              ? { maxHeight: '85%', paddingBottom: footer ? 0 : Math.max(insets.bottom, spacing.md) }
              : { flex: 1, marginTop: insets.top + spacing.sm },
          ]}
        >
          <View style={[styles.grabber, { backgroundColor: colors.separator }]} />
          <View style={styles.header}>
            <Pressable
              onPress={onClose}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              accessibilityRole="button"
              accessibilityLabel={cancel}
              style={({ pressed }) => [styles.headerSide, styles.headerLeft, pressed && styles.pressed]}
            >
              <ThemedText variant="bodyLarge" color="primary" numberOfLines={1}>
                {cancel}
              </ThemedText>
            </Pressable>
            <ThemedText variant="rowTitle" numberOfLines={1} accessibilityRole="header" style={styles.title}>
              {title}
            </ThemedText>
            <View style={[styles.headerSide, styles.headerRight]}>
              {actionLabel && onAction ? (
                <Pressable
                  onPress={actionLoading ? undefined : onAction}
                  disabled={actionDisabled || actionLoading}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  accessibilityRole="button"
                  accessibilityLabel={actionLabel}
                  accessibilityState={{ disabled: !!actionDisabled, busy: !!actionLoading }}
                  style={({ pressed }) => [styles.actionButton, (pressed || actionDisabled) && styles.pressed]}
                >
                  {actionLoading ? (
                    <ActivityIndicator size="small" color={colors.primary} />
                  ) : (
                    <ThemedText variant="rowTitle" color="primary" numberOfLines={1}>
                      {actionLabel}
                    </ThemedText>
                  )}
                </Pressable>
              ) : null}
            </View>
          </View>
          {bare ? (
            <View style={styles.body}>{children}</View>
          ) : (
            <KeyboardAwareScrollView
              style={compact ? styles.bodyCompact : styles.body}
              contentContainerStyle={[styles.content, spaced && styles.contentSpaced]}
              keyboardShouldPersistTaps="handled"
              bottomOffset={footer ? 110 : 24}
            >
              {children}
            </KeyboardAwareScrollView>
          )}
          {footer ? <BottomActionBar followKeyboard>{footer}</BottomActionBar> : null}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)' },
  backdropCompact: { justifyContent: 'flex-end' },
  dismiss: { flex: 1 },
  sheet: {
    borderTopLeftRadius: borderRadius.xl,
    borderTopRightRadius: borderRadius.xl,
    overflow: 'hidden',
  },
  grabber: { width: 36, height: 5, borderRadius: 3, alignSelf: 'center', marginTop: spacing.sm },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 44,
    paddingHorizontal: spacing.md,
    marginTop: spacing.xs,
  },
  headerSide: { width: 88, minHeight: 44, justifyContent: 'center' },
  headerLeft: { alignItems: 'flex-start' },
  headerRight: { alignItems: 'flex-end' },
  title: { flex: 1, textAlign: 'center' },
  actionButton: { minHeight: 44, minWidth: 44, justifyContent: 'center', alignItems: 'flex-end' },
  pressed: { opacity: 0.5 },
  body: { flex: 1 },
  bodyCompact: { flexGrow: 0, flexShrink: 1 },
  content: { paddingHorizontal: spacing.md, paddingBottom: spacing.lg },
  contentSpaced: { gap: spacing.md },
});
