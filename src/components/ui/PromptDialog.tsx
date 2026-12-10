import React, { useEffect, useMemo, useState } from 'react';
import {
  View,
  TextInput,
  Modal,
  Pressable,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { create } from 'zustand';
import { useTranslation } from 'react-i18next';
import { spacing, borderRadius, createTypography, type ThemeColors } from '../../theme';
import { useTheme } from '../../hooks/useTheme';
import { Button } from './Button';
import { ThemedText } from './ThemedText';

/** Dialog buttons stack vertically when a label is longer than this many characters. */
const STACK_AT = 14;

export interface PromptOptions {
  title: string;
  message?: string;
  placeholder?: string;
  initialValue?: string;
  secure?: boolean;
  keyboardType?: 'default' | 'number-pad';
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  /** Return an error message to block submit, or null when the text is valid. */
  validate?: (text: string) => string | null;
}

interface PromptState {
  visible: boolean;
  options: PromptOptions | null;
  resolve: ((value: string | null) => void) | null;
  show: (options: PromptOptions) => Promise<string | null>;
  respond: (value: string | null) => void;
}

export const usePromptStore = create<PromptState>((set, get) => ({
  visible: false,
  options: null,
  resolve: null,

  show: (options) => {
    // A second prompt while one is open cancels the first.
    get().resolve?.(null);
    return new Promise<string | null>((resolve) => {
      set({ visible: true, options, resolve });
    });
  },

  respond: (value) => {
    const { resolve } = get();
    set({ visible: false, options: null, resolve: null });
    resolve?.(value);
  },
}));

/** Cross-platform replacement for Alert.prompt. Resolves with the text, or null when cancelled. */
export function prompt(options: PromptOptions): Promise<string | null> {
  return usePromptStore.getState().show(options);
}

export function PromptDialogRoot() {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { t } = useTranslation();
  const { visible, options, respond } = usePromptStore();
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (visible) {
      setText(options?.initialValue ?? '');
      setError(null);
    }
  }, [visible, options]);

  const destructive = options?.destructive ?? false;
  const stacked = Math.max((options?.cancelLabel ?? t('common.cancel')).length, (options?.confirmLabel ?? t('common.confirm')).length) > STACK_AT;

  function submit() {
    const message = options?.validate?.(text) ?? null;
    if (message) {
      setError(message);
      return;
    }
    respond(text);
  }

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={() => respond(null)}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.flex}
      >
        <Pressable style={styles.overlay} onPress={() => respond(null)}>
          <Pressable style={styles.card} onPress={(e) => e.stopPropagation()}>
            {options && (
              <>
                <ThemedText variant="title" style={styles.title}>{options.title}</ThemedText>
                {options.message ? <ThemedText variant="secondary" style={styles.message}>{options.message}</ThemedText> : null}
                <TextInput
                  style={[styles.input, error ? { borderColor: colors.error, borderWidth: 1 } : null]}
                  value={text}
                  onChangeText={(v) => {
                    setText(v);
                    if (error) setError(null);
                  }}
                  placeholder={options.placeholder}
                  placeholderTextColor={colors.textPlaceholder}
                  secureTextEntry={options.secure}
                  keyboardType={options.keyboardType ?? 'default'}
                  autoFocus
                  autoCapitalize="none"
                  autoCorrect={false}
                  returnKeyType="done"
                  onSubmitEditing={submit}
                  accessibilityLabel={options.placeholder ?? options.title}
                />
                {error ? <ThemedText variant="footnote" color="error" style={{ marginTop: spacing.xs }}>{error}</ThemedText> : null}
                <View style={[styles.buttons, stacked && styles.buttonsStacked]}>
                  <Button
                    title={options.cancelLabel ?? t('common.cancel')}
                    variant="secondary"
                    onPress={() => respond(null)}
                    style={stacked ? styles.buttonStacked : styles.button}
                  />
                  <Button
                    title={options.confirmLabel ?? t('common.confirm')}
                    variant={destructive ? 'destructive' : 'primary'}
                    onPress={submit}
                    style={stacked ? styles.buttonStacked : styles.button}
                  />
                </View>
              </>
            )}
          </Pressable>
        </Pressable>
      </KeyboardAvoidingView>
    </Modal>
  );
}

function createStyles(colors: ThemeColors) {
  const typography = createTypography(colors);
  return StyleSheet.create({
    flex: { flex: 1 },
    overlay: {
      flex: 1,
      backgroundColor: 'rgba(0,0,0,0.4)',
      justifyContent: 'center',
      paddingHorizontal: spacing.lg,
    },
    card: {
      backgroundColor: colors.surface,
      borderRadius: borderRadius.xl,
      padding: spacing.lg,
    },
    title: {
      textAlign: 'center',
      marginBottom: spacing.xs,
    },
    message: {
      textAlign: 'center',
      marginBottom: spacing.md,
    },
    input: {
      borderRadius: borderRadius.input,
      paddingHorizontal: spacing.md,
      minHeight: 48,
      ...typography.bodyLarge,
      backgroundColor: colors.surfaceVariant,
      marginTop: spacing.xs,
    },
    buttons: {
      flexDirection: 'row',
      gap: spacing.sm,
      marginTop: spacing.md,
    },
    button: { flex: 1, minWidth: 0 },
    buttonsStacked: { flexDirection: 'column-reverse' },
    buttonStacked: { alignSelf: 'stretch' },
  });
}
