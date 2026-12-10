import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { View, StyleSheet } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { AppLogo } from '../../src/components/ui/AppLogo';
import { useTranslation } from 'react-i18next';
import { authApi } from '../../src/api/auth';
import { useTheme } from '../../src/hooks/useTheme';
import { Button, ThemedText } from '../../src/components/ui';
import { showToast } from '../../src/utils/feedback';

const COOLDOWN_SECONDS = 60;

export default function ConfirmEmailScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const theme = useTheme();
  const { email } = useLocalSearchParams<{ email: string }>();

  const [resending, setResending] = useState(false);
  const [cooldown, setCooldown] = useState(0);

  const s = useMemo(() => createStyles(theme), [theme]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  const handleResend = useCallback(async () => {
    if (!email || cooldown > 0) return;
    setResending(true);
    try {
      await authApi.resendConfirmation(email);
      showToast.success(t('auth.checkEmail'), t('auth.confirmationResent'));
      setCooldown(COOLDOWN_SECONDS);
    } catch {
      showToast.error(t('common.error'), t('error.generic'));
    } finally {
      setResending(false);
    }
  }, [email, cooldown, t]);

  return (
    <SafeAreaView style={s.safe} edges={['top', 'bottom']}>
      <KeyboardAwareScrollView
        style={s.container}
        contentContainerStyle={s.scrollContent}
        keyboardShouldPersistTaps="handled"
        bounces={false}
        bottomOffset={20}
      >
        <View style={s.brand}>
          <AppLogo size="md" />
          <ThemedText variant="title" style={s.brandName}>Storno.ro</ThemedText>
        </View>

        <View style={s.content}>
          <View style={[s.mailCircle, { backgroundColor: theme.colors.primaryTint }]}>
            <Ionicons name="mail-open-outline" size={32} color={theme.colors.onPrimaryTint} />
          </View>

          <ThemedText variant="title" style={s.center}>{t('auth.checkEmail')}</ThemedText>
          <ThemedText variant="secondary" style={s.center}>{t('auth.checkEmailDesc')}</ThemedText>

          {email ? <ThemedText variant="rowTitle" color="primary" style={s.center}>{email}</ThemedText> : null}

          <View style={s.actions}>
            <Button
              title={cooldown > 0
                ? `${t('auth.resendConfirmation')} (${cooldown}s)`
                : t('auth.resendConfirmation')}
              variant="secondary"
              icon="refresh-outline"
              onPress={handleResend}
              loading={resending}
              disabled={cooldown > 0}
              fullWidth
            />
            <Button
              title={t('auth.backToLogin')}
              onPress={() => router.replace('/(auth)/login')}
              fullWidth
            />
          </View>

          <ThemedText variant="footnote" style={s.center}>{t('auth.spamHint')}</ThemedText>
        </View>
      </KeyboardAwareScrollView>
    </SafeAreaView>
  );
}

function createStyles({ colors, spacing }: ReturnType<typeof useTheme>) {
  return StyleSheet.create({
    safe: { flex: 1, backgroundColor: colors.groupedBackground },
    container: { flex: 1 },
    scrollContent: { flexGrow: 1, justifyContent: 'center', paddingVertical: spacing.xl },
    brand: { alignItems: 'center', marginBottom: spacing.lg },
    brandName: { marginTop: spacing.sm },
    content: { alignItems: 'center', marginHorizontal: spacing.lg, gap: spacing.smd },
    mailCircle: {
      width: 72,
      height: 72,
      borderRadius: 36,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: spacing.sm,
    },
    center: { textAlign: 'center' },
    actions: { alignSelf: 'stretch', gap: spacing.smd, marginVertical: spacing.md },
  });
}
