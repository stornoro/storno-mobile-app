import React, { useMemo } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  View,
} from 'react-native';
import { useTranslation } from 'react-i18next';

import { useTheme } from '../../hooks/useTheme';
import { spacing, borderRadius, type ThemeColors } from '../../theme';
import { IconButton } from '../ui/IconButton';
import { ThemedText } from '../ui/ThemedText';

interface PosSheetProps {
  visible: boolean;
  onClose: () => void;
  title?: string;
  /** Header controls shown before the close button. */
  actions?: React.ReactNode;
  /** Lifts the sheet above the keyboard while typing. */
  keyboard?: boolean;
  /** Tapping the dimmed area closes the sheet. */
  dismissOnBackdrop?: boolean;
  /** Close button in the header. */
  showClose?: boolean;
  /** Share of the screen height the sheet may use. */
  maxHeight?: `${number}%`;
  children: React.ReactNode;
}

/**
 * Bottom sheet shell shared by the POS flows: dimmed backdrop, 24pt top corners,
 * grouped background so Sections inside read as grouped lists.
 */
export function PosSheet({
  visible,
  onClose,
  title,
  actions,
  keyboard,
  dismissOnBackdrop = true,
  showClose = true,
  maxHeight,
  children,
}: PosSheetProps) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { t } = useTranslation();

  const hasHeader = !!title || !!actions || showClose;

  const body = (
    <View style={styles.overlay}>
      {dismissOnBackdrop ? (
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessible={false} />
      ) : null}
      <View style={[styles.sheet, maxHeight ? { maxHeight } : null]}>
        <View style={styles.handle} />
        {hasHeader ? (
          <View style={styles.headerRow}>
            <ThemedText variant="sectionTitle" numberOfLines={1} style={styles.title} accessibilityRole="header">
              {title ?? ''}
            </ThemedText>
            <View style={styles.headerActions}>
              {actions}
              {showClose ? (
                <IconButton
                  icon="close"
                  variant="filled"
                  size={36}
                  onPress={onClose}
                  accessibilityLabel={t('common.close')}
                />
              ) : null}
            </View>
          </View>
        ) : null}
        {children}
      </View>
    </View>
  );

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      {keyboard ? (
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.flex}>
          {body}
        </KeyboardAvoidingView>
      ) : (
        body
      )}
    </Modal>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    flex: { flex: 1 },
    overlay: {
      flex: 1,
      backgroundColor: 'rgba(0,0,0,0.45)',
      justifyContent: 'flex-end',
    },
    sheet: {
      backgroundColor: colors.groupedBackground,
      borderTopLeftRadius: borderRadius.xl,
      borderTopRightRadius: borderRadius.xl,
      paddingHorizontal: spacing.md,
      paddingTop: spacing.sm,
      paddingBottom: spacing.lg + spacing.sm,
    },
    handle: {
      alignSelf: 'center',
      width: 40,
      height: 4,
      borderRadius: 2,
      backgroundColor: colors.border,
      marginBottom: spacing.sm,
    },
    headerRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: spacing.sm,
      marginBottom: spacing.sm,
    },
    title: { flex: 1 },
    headerActions: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.xs,
    },
  });
}
