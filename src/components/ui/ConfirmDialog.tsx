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
import { useConfirmStore } from '../../stores/confirmStore';
import { spacing, borderRadius, type ThemeColors } from '../../theme';
import { useTheme } from '../../hooks/useTheme';

/** Dialog buttons stack vertically when a label is longer than this many characters. */
const STACK_AT = 14;

export function ConfirmDialogRoot() {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { t } = useTranslation();
  const { visible, options, respond } = useConfirmStore();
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
      respond(false);
    }
  }, [visible, respond]);

  const destructive = options?.destructive ?? false;
  const stacked = Math.max((options?.cancelLabel ?? t('common.cancel')).length, (options?.confirmLabel ?? t('common.confirm')).length) > STACK_AT;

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
          <Pressable style={[style, styles.backdrop]} onPress={() => respond(false)} />
        ) : null
      }
    >
      <BottomSheetView style={styles.content}>
        {options && (
          <>
            <View style={[styles.iconCircle, { backgroundColor: destructive ? colors.errorTint : colors.infoTint }]}>
              <Icon
                name={destructive ? 'warning' : 'information-circle'}
                size={28}
                color={destructive ? colors.onErrorTint : colors.onInfoTint}
              />
            </View>

            <ThemedText variant="title" style={styles.title}>{options.title}</ThemedText>
            {options.message ? <ThemedText variant="secondary" style={styles.message}>{options.message}</ThemedText> : null}

            <View style={[styles.buttons, stacked && styles.buttonsStacked]}>
              <Button
                title={options.cancelLabel ?? t('common.cancel')}
                variant="secondary"
                onPress={() => respond(false)}
                style={stacked ? styles.buttonStacked : styles.button}
              />
              <Button
                title={options.confirmLabel ?? t('common.confirm')}
                variant={destructive ? 'destructive' : 'primary'}
                onPress={() => respond(true)}
                style={stacked ? styles.buttonStacked : styles.button}
              />
            </View>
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
      backgroundColor: colors.surface,
      borderTopLeftRadius: borderRadius.xl,
      borderTopRightRadius: borderRadius.xl,
    },
    handleBar: {
      width: 36,
      height: 4,
      borderRadius: 2,
      backgroundColor: colors.separator,
    },
    content: {
      alignItems: 'center',
      paddingHorizontal: spacing.lg,
      paddingBottom: 34,
    },
    iconCircle: {
      width: 56,
      height: 56,
      borderRadius: 28,
      justifyContent: 'center',
      alignItems: 'center',
      marginBottom: spacing.md,
    },
    title: {
      textAlign: 'center',
      marginBottom: spacing.xs,
    },
    message: {
      textAlign: 'center',
      marginBottom: spacing.md,
    },
    buttons: {
      flexDirection: 'row',
      gap: spacing.sm,
      marginTop: spacing.md,
      width: '100%',
    },
    button: { flex: 1, minWidth: 0 },
    buttonsStacked: { flexDirection: 'column-reverse' },
    buttonStacked: { alignSelf: 'stretch' },
  });
}
