import React, { useCallback, useEffect, useMemo, useRef } from 'react';
import {
  View,
  Pressable,
  StyleSheet,
} from 'react-native';
import BottomSheet, { BottomSheetView } from '@gorhom/bottom-sheet';
import { Icon } from './Icon';
import { Button } from './Button';
import { ThemedText } from './ThemedText';
import { useTranslation } from 'react-i18next';
import { useActionSheetStore } from '../../stores/actionSheetStore';
import { spacing, borderRadius, type ThemeColors } from '../../theme';
import { useTheme } from '../../hooks/useTheme';

export function ActionSheetRoot() {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { t } = useTranslation();
  const { visible, options, dismiss } = useActionSheetStore();
  const bottomSheetRef = useRef<BottomSheet>(null);

  useEffect(() => {
    if (visible) {
      bottomSheetRef.current?.expand();
    } else {
      bottomSheetRef.current?.close();
    }
  }, [visible]);

  const handleSheetChanges = useCallback((index: number) => {
    if (index === -1 && visible) {
      dismiss();
    }
  }, [visible, dismiss]);

  const handleAction = useCallback((onPress: () => void) => {
    dismiss();
    onPress();
  }, [dismiss]);

  return (
    <BottomSheet
      ref={bottomSheetRef}
      index={-1}
      enableDynamicSizing
      enablePanDownToClose
      onChange={handleSheetChanges}
      backgroundStyle={styles.sheetBackground}
      handleIndicatorStyle={styles.handleBar}
      backdropComponent={({ style }) =>
        visible ? (
          <Pressable style={[style, styles.backdrop]} onPress={dismiss} />
        ) : null
      }
    >
      <BottomSheetView style={styles.sheet}>
        {options && (
          <>
            {options.title && (
              <ThemedText variant="rowTitle" style={styles.title}>{options.title}</ThemedText>
            )}
            {options.message && (
              <ThemedText variant="footnote" style={styles.message}>{options.message}</ThemedText>
            )}

            <View style={styles.actions}>
              {options.actions.map((action, i) => (
                <React.Fragment key={i}>
                  {i > 0 ? <View style={[styles.separator, { backgroundColor: colors.separator }]} /> : null}
                  <Pressable
                    style={({ pressed }) => [styles.actionItem, pressed && styles.actionItemPressed]}
                    onPress={() => handleAction(action.onPress)}
                    accessibilityRole="button"
                  >
                    {action.icon && (
                      <Icon
                        name={action.icon as any}
                        size={20}
                        color={action.destructive ? colors.error : colors.primaryText}
                      />
                    )}
                    <ThemedText variant="bodyLarge" style={{ color: action.destructive ? colors.error : colors.primaryText }}>
                      {action.label}
                    </ThemedText>
                  </Pressable>
                </React.Fragment>
              ))}
            </View>

            <Button
              title={options.cancelLabel ?? t('common.cancel')}
              variant="secondary"
              onPress={dismiss}
              style={styles.cancelButton}
            />
          </>
        )}
      </BottomSheetView>
    </BottomSheet>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    backdrop: {
      backgroundColor: 'rgba(0,0,0,0.4)',
    },
    sheetBackground: {
      backgroundColor: colors.groupedBackground,
      borderTopLeftRadius: borderRadius.xl,
      borderTopRightRadius: borderRadius.xl,
    },
    sheet: {
      paddingBottom: 34,
      paddingTop: spacing.xs,
    },
    handleBar: {
      width: 36,
      height: 4,
      borderRadius: 2,
      backgroundColor: colors.separator,
    },
    title: {
      textAlign: 'center',
      paddingHorizontal: spacing.lg,
      marginBottom: spacing.xs,
    },
    message: {
      textAlign: 'center',
      paddingHorizontal: spacing.lg,
      marginBottom: spacing.sm,
    },
    actions: {
      marginHorizontal: spacing.md,
      backgroundColor: colors.surface,
      borderRadius: borderRadius.group,
      overflow: 'hidden',
      marginBottom: spacing.sm,
    },
    actionItem: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
      minHeight: 52,
      paddingHorizontal: spacing.lg,
    },
    actionItemPressed: {
      backgroundColor: colors.surfaceVariant,
    },
    separator: {
      height: StyleSheet.hairlineWidth,
      marginLeft: spacing.lg,
    },
    cancelButton: {
      marginHorizontal: spacing.md,
    },
  });
}
