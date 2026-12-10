import React from 'react';
import { View, StyleSheet } from 'react-native';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Icon } from '../src/components/ui/Icon';
import { Button, ThemedText } from '../src/components/ui';
import { spacing } from '../src/theme';
import { useTheme } from '../src/hooks/useTheme';

export default function NotFoundScreen() {
  const { colors, commonStyles } = useTheme();
  const router = useRouter();
  const { t } = useTranslation();

  return (
    <View style={commonStyles.center}>
      <Icon name="help-circle-outline" size={56} color={colors.textTertiary} />
      <ThemedText variant="sectionTitle" color="secondary" style={styles.title}>{t('common.pageNotFound')}</ThemedText>
      <Button title={t('common.backToHome')} onPress={() => router.replace('/(tabs)')} style={styles.button} />
    </View>
  );
}

const styles = StyleSheet.create({
  title: { marginTop: spacing.md },
  button: { marginTop: spacing.lg, paddingHorizontal: spacing.lg },
});
