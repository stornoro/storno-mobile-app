import React from 'react';
import { StyleSheet, View } from 'react-native';

import { spacing } from '../../theme';
import { TextField, type TextFieldProps } from '../ui/TextField';
import { ThemedText } from '../ui/ThemedText';

interface AmountFieldProps extends TextFieldProps {
  /** Unit shown after the field, for example % or the currency code. */
  suffix?: string;
}

/** Decimal input with a unit label beside it. */
export function AmountField({ suffix, style, ...rest }: AmountFieldProps) {
  return (
    <View style={styles.row}>
      <TextField {...rest} style={[styles.field, style]} />
      {suffix ? (
        <ThemedText variant="rowTitle" color="secondary" style={styles.suffix}>
          {suffix}
        </ThemedText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  field: { flex: 1 },
  suffix: { minWidth: 36, textAlign: 'center' },
});
