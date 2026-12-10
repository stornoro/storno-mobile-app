import React from 'react';
import { View, ActivityIndicator, StyleSheet } from 'react-native';
import { ThemedText } from './ThemedText';
import { spacing } from '../../theme';
import { useTheme } from '../../hooks/useTheme';

interface Props {
  message?: string;
}

export function LoadingScreen({ message }: Props) {
  const { colors, commonStyles } = useTheme();
  return (
    <View style={commonStyles.center}>
      <ActivityIndicator size="large" color={colors.primary} />
      {message ? <ThemedText variant="secondary" style={styles.text}>{message}</ThemedText> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  text: { marginTop: spacing.smd },
});
