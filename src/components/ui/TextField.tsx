import React, { forwardRef, useState } from 'react';
import { StyleSheet, TextInput, View, type NativeSyntheticEvent, type TextInputFocusEventData, type StyleProp, type TextInputProps, type ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Icon } from './Icon';
import { IconButton } from './IconButton';
import { borderRadius, controlHeights, iconSizes, spacing } from '../../theme';
import { useTheme } from '../../hooks/useTheme';
import { ThemedText } from './ThemedText';

export interface TextFieldProps extends Omit<TextInputProps, 'style'> {
  label?: string;
  error?: string;
  helper?: string;
  leadingIcon?: keyof typeof Ionicons.glyphMap;
  /** Adds a show/hide toggle and hides the text while off. */
  secureToggle?: boolean;
  showLabel?: string;
  hideLabel?: string;
  /**
   * `boxed` is a standalone rounded field. `row` is a borderless row for use inside a Section:
   * the label on the left, the value right-aligned (multiline fields stack the label above).
   */
  variant?: 'boxed' | 'row';
  /** Style of the outer wrapper. */
  style?: StyleProp<ViewStyle>;
  /** Replaces the native input, for example BottomSheetTextInput inside a sheet. */
  inputComponent?: React.ComponentType<any>;
}

export const TextField = forwardRef<TextInput, TextFieldProps>(function TextField(
  {
    label,
    error,
    helper,
    leadingIcon,
    secureToggle,
    showLabel = 'Show',
    hideLabel = 'Hide',
    variant = 'boxed',
    style,
    inputComponent,
    accessibilityLabel,
    editable = true,
    onFocus,
    onBlur,
    ...rest
  },
  ref,
) {
  const { colors, typography } = useTheme();
  const [focused, setFocused] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const secure = secureToggle ? !revealed : rest.secureTextEntry;

  const Input: React.ComponentType<any> = inputComponent ?? TextInput;
  const multiline = !!rest.multiline;
  const borderColor = error ? colors.error : focused ? colors.primary : colors.border;

  if (variant === 'row') {
    const stacked = !!rest.multiline;
    return (
      <View style={style}>
        <View style={[styles.row, stacked && styles.rowStacked, !editable && { opacity: 0.55 }]}>
          {label ? (
            <ThemedText variant={stacked ? 'footnote' : 'bodyLarge'} style={stacked ? undefined : styles.rowLabel} numberOfLines={stacked ? undefined : 2}>
              {label}
            </ThemedText>
          ) : null}
          <Input
            placeholderTextColor={colors.textPlaceholder}
            {...rest}
            ref={ref}
            editable={editable}
            secureTextEntry={secure}
            accessibilityLabel={accessibilityLabel ?? label ?? rest.placeholder}
            onFocus={(e: NativeSyntheticEvent<TextInputFocusEventData>) => {
              onFocus?.(e);
            }}
            onBlur={(e: NativeSyntheticEvent<TextInputFocusEventData>) => {
              onBlur?.(e);
            }}
            style={[
              typography.bodyLarge,
              stacked ? styles.rowInputStacked : styles.rowInput,
              { color: colors.text },
            ]}
          />
        </View>
        {error ? (
          <ThemedText variant="footnote" color="error" accessibilityLiveRegion="polite" style={styles.rowMessage}>
            {error}
          </ThemedText>
        ) : helper ? (
          <ThemedText variant="footnote" style={styles.rowMessage}>
            {helper}
          </ThemedText>
        ) : null}
      </View>
    );
  }

  return (
    <View style={style}>
      {label ? (
        <ThemedText variant="footnote" style={styles.label}>
          {label}
        </ThemedText>
      ) : null}
      <View
        style={[
          styles.field,
          { backgroundColor: colors.surface, borderColor, borderWidth: focused || error ? 1.5 : StyleSheet.hairlineWidth },
          multiline && styles.fieldMultiline,
          !editable && { opacity: 0.55 },
        ]}
      >
        {leadingIcon ? <Icon name={leadingIcon} size={iconSizes.md} color={colors.textTertiary} /> : null}
        <Input
          placeholderTextColor={colors.textPlaceholder}
          {...rest}
          ref={ref}
          editable={editable}
          secureTextEntry={secure}
          accessibilityLabel={accessibilityLabel ?? label ?? rest.placeholder}
          onFocus={(e: NativeSyntheticEvent<TextInputFocusEventData>) => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e: NativeSyntheticEvent<TextInputFocusEventData>) => {
            setFocused(false);
            onBlur?.(e);
          }}
          style={[typography.bodyLarge, styles.input, multiline && styles.inputMultiline, { color: colors.text }]}
        />
        {secureToggle ? (
          <IconButton
            icon={revealed ? 'eye-off-outline' : 'eye-outline'}
            accessibilityLabel={revealed ? hideLabel : showLabel}
            size={36}
            onPress={() => setRevealed((v) => !v)}
          />
        ) : null}
      </View>
      {error ? (
        <ThemedText variant="footnote" color="error" accessibilityLiveRegion="polite" style={styles.message}>
          {error}
        </ThemedText>
      ) : helper ? (
        <ThemedText variant="footnote" style={styles.message}>
          {helper}
        </ThemedText>
      ) : null}
    </View>
  );
});

const styles = StyleSheet.create({
  label: { marginBottom: 6, marginHorizontal: 2 },
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    height: controlHeights.lg,
    paddingHorizontal: spacing.smd,
    gap: spacing.sm,
    borderRadius: borderRadius.input,
  },
  fieldMultiline: { height: undefined, minHeight: 112, alignItems: 'flex-start', paddingVertical: spacing.smd },
  input: { flex: 1, paddingVertical: 0, height: '100%' },
  inputMultiline: { height: undefined, alignSelf: 'stretch', textAlignVertical: 'top' },
  message: { marginTop: 6, marginHorizontal: 2 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: controlHeights.md,
    paddingHorizontal: spacing.md,
    gap: spacing.smd,
  },
  rowStacked: { flexDirection: 'column', alignItems: 'stretch', gap: spacing.xs, paddingVertical: spacing.smd },
  rowLabel: { maxWidth: '45%' },
  rowInput: { flex: 1, textAlign: 'right', paddingVertical: spacing.smd },
  rowInputStacked: { minHeight: 72, textAlignVertical: 'top', paddingVertical: 0 },
  rowMessage: { marginHorizontal: spacing.md, marginBottom: spacing.sm },
});
