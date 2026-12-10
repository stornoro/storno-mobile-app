import React, { useMemo, useState } from 'react';
import { Modal, Pressable, StyleSheet, View, Platform } from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import { useTranslation } from 'react-i18next';
import { useTheme } from '../../hooks/useTheme';
import { spacing, borderRadius, type ThemeColors } from '../../theme';
import { Button } from './Button';
import { ThemedText } from './ThemedText';

interface Props {
  value: Date;
  onConfirm: (d: Date) => void;
  onCancel: () => void;
  /** When given, a ghost destructive "clear date" action is shown. */
  onClear?: () => void;
  title?: string;
  minimumDate?: Date;
  maximumDate?: Date;
}

/**
 * Clamps a date into [min, max]. iOS's UIDatePicker throws
 * NSInternalInconsistencyException ("Unable to set a visible month that is
 * before the minimum or after the maximum date") if `value` is outside the
 * allowed range, even momentarily during render.
 */
function clampDate(value: Date, min?: Date, max?: Date): Date {
  let d = value;
  if (min && d.getTime() < min.getTime()) d = min;
  if (max && d.getTime() > max.getTime()) d = max;
  return d;
}

export function DatePickerModal({ value, onConfirm, onCancel, onClear, title, minimumDate, maximumDate }: Props) {
  const { colors, isDark } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { t } = useTranslation();
  // Defensive: if min > max for any reason, drop max so we never pass an
  // impossible range to UIDatePicker.
  const safeMax = minimumDate && maximumDate && maximumDate.getTime() < minimumDate.getTime()
    ? undefined
    : maximumDate;
  const [date, setDate] = useState(() => clampDate(value, minimumDate, safeMax));

  return (
    <Modal transparent animationType="fade" onRequestClose={onCancel}>
      <Pressable style={styles.overlay} onPress={onCancel} accessibilityLabel={t('common.close')}>
        <Pressable style={styles.sheet} onPress={(e) => e.stopPropagation()} accessible={false}>
          {title ? (
            <ThemedText variant="rowTitle" style={styles.title}>
              {title}
            </ThemedText>
          ) : null}
          <DateTimePicker
            value={date}
            mode="date"
            display={Platform.OS === 'ios' ? 'inline' : 'default'}
            themeVariant={isDark ? 'dark' : 'light'}
            accentColor={colors.primary}
            onChange={(_, d) => {
              if (d) setDate(clampDate(d, minimumDate, safeMax));
            }}
            minimumDate={minimumDate}
            maximumDate={safeMax}
            locale="ro"
          />
          <View style={styles.actions}>
            <Button title={t('common.cancel')} variant="secondary" size="md" onPress={onCancel} style={styles.action} />
            <Button title={t('common.confirm')} size="md" onPress={() => onConfirm(date)} style={styles.action} />
          </View>
          {onClear ? (
            <Button
              title={t('common.clearDate')}
              variant="ghost"
              size="md"
              onPress={onClear}
              style={styles.clear}
              tone="destructive"
            />
          ) : null}
        </Pressable>
      </Pressable>
    </Modal>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    overlay: {
      flex: 1,
      backgroundColor: 'rgba(0,0,0,0.4)',
      justifyContent: 'center',
      paddingHorizontal: spacing.md,
    },
    sheet: {
      backgroundColor: colors.surface,
      borderRadius: borderRadius.xl,
      padding: spacing.md,
    },
    title: { textAlign: 'center', marginBottom: spacing.sm },
    actions: {
      flexDirection: 'row',
      marginTop: spacing.smd,
      gap: spacing.sm,
    },
    action: { flex: 1 },
    clear: { marginTop: spacing.xs },
  });
}
