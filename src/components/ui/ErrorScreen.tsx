import React from 'react';
import { View, StyleSheet } from 'react-native';
import { Icon } from './Icon';
import { Button } from './Button';
import { ThemedText } from './ThemedText';
import { useTranslation } from 'react-i18next';
import { spacing } from '../../theme';
import { useTheme } from '../../hooks/useTheme';

interface Props {
  message?: string;
  onRetry?: () => void;
}

export function ErrorScreen({ message, onRetry }: Props) {
  const { colors, commonStyles } = useTheme();
  const { t } = useTranslation();
  return (
    <View style={commonStyles.center}>
      <Icon name="alert-circle-outline" size={48} color={colors.error} />
      <ThemedText variant="bodyLarge" style={styles.text}>{message ?? t('error.generic')}</ThemedText>
      {onRetry && (
        <Button title={t('common.retry')} variant="secondary" onPress={onRetry} style={styles.button} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  text: { marginTop: spacing.smd, textAlign: 'center', paddingHorizontal: spacing.xl },
  button: { marginTop: spacing.md },
});
