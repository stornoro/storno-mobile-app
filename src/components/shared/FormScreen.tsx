import React from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import { BottomActionBar } from '../ui/BottomActionBar';
import { spacing } from '../../theme';
import { useTheme } from '../../hooks/useTheme';

export interface FormScreenProps {
  children: React.ReactNode;
  /** Content of the BottomActionBar pinned above the keyboard. Omit for a form without a submit bar. */
  footer?: React.ReactNode;
  contentStyle?: StyleProp<ViewStyle>;
}

/** Page shell for create/edit forms: grouped background, keyboard aware scrolling and a bar that follows the keyboard. */
export function FormScreen({ children, footer, contentStyle }: FormScreenProps) {
  const { colors } = useTheme();
  return (
    <View style={[styles.screen, { backgroundColor: colors.groupedBackground }]}>
      <KeyboardAwareScrollView
        style={styles.screen}
        contentContainerStyle={[styles.content, contentStyle]}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
        bottomOffset={footer ? 110 : 24}
      >
        {children}
      </KeyboardAwareScrollView>
      {footer ? <BottomActionBar followKeyboard>{footer}</BottomActionBar> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { paddingHorizontal: spacing.md, paddingTop: spacing.xs, paddingBottom: spacing.xl },
});
