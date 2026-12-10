import React, { useState, useMemo } from 'react';
import { View, StyleSheet } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { AppLogo } from '../../src/components/ui/AppLogo';
import { useTranslation } from 'react-i18next';
import { authApi } from '../../src/api/auth';
import { useTheme } from '../../src/hooks/useTheme';
import { Button, TextField, ThemedText } from '../../src/components/ui';
import { showToast } from '../../src/utils/feedback';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function ForgotPasswordScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const theme = useTheme();
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  // Validation
  const [emailTouched, setEmailTouched] = useState(false);
  const emailError = emailTouched && email.length > 0 && !EMAIL_REGEX.test(email)
    ? t('auth.emailInvalid')
    : emailTouched && !email.trim()
    ? t('auth.emailRequired')
    : '';

  const s = useMemo(() => createStyles(theme), [theme]);

  const handleSubmit = async () => {
    setEmailTouched(true);
    if (!email.trim() || !EMAIL_REGEX.test(email.trim())) return;
    setLoading(true);
    try {
      await authApi.forgotPassword(email.trim());
      setSent(true);
    } catch {
      showToast.error(t('auth.forgotPasswordTitle'), t('auth.resetError'));
    } finally {
      setLoading(false);
    }
  };

  const handleRetry = () => {
    setSent(false);
    setEmailTouched(false);
  };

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
          <ThemedText variant="secondary">{t('auth.forgotPasswordSubtitle')}</ThemedText>
        </View>

        <View style={s.form}>
          {sent ? (
            <View style={s.success}>
              <View style={[s.checkCircle, { backgroundColor: theme.colors.successTint }]}>
                <Ionicons name="checkmark" size={32} color={theme.colors.onSuccessTint} />
              </View>
              <ThemedText variant="title" style={s.center}>{t('auth.forgotPasswordCheckInbox')}</ThemedText>
              <ThemedText variant="secondary" style={s.center}>{t('auth.forgotPasswordSentLink')}</ThemedText>
              <ThemedText variant="rowTitle" color="primary" style={s.center}>{email}</ThemedText>
              <ThemedText variant="footnote" style={s.center}>{t('auth.forgotPasswordCheckSpam')}</ThemedText>
              <View style={s.actions}>
                <Button title={t('auth.forgotPasswordRetry')} variant="secondary" onPress={handleRetry} fullWidth />
                <Button title={t('auth.backToLogin')} onPress={() => router.back()} fullWidth />
              </View>
            </View>
          ) : (
            <>
              <ThemedText variant="title">{t('auth.forgotPasswordTitle')}</ThemedText>
              <ThemedText variant="secondary" style={s.instructions}>
                {t('auth.forgotPasswordInstructions')}
              </ThemedText>

              <TextField
                label={t('auth.email')}
                value={email}
                onChangeText={setEmail}
                placeholder="email@exemplu.ro"
                leadingIcon="mail-outline"
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                autoComplete="email"
                error={emailError || undefined}
                onBlur={() => setEmailTouched(true)}
              />

              <Button
                title={t('auth.sendResetLink')}
                onPress={handleSubmit}
                loading={loading}
                fullWidth
                style={s.submit}
              />
              <Button
                title={t('auth.backToLogin')}
                variant="ghost"
                icon="arrow-back"
                onPress={() => router.back()}
                fullWidth
              />
            </>
          )}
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
    brand: { alignItems: 'center', marginBottom: spacing.lg, gap: spacing.xs },
    brandName: { marginTop: spacing.sm },
    form: { marginHorizontal: spacing.lg },
    instructions: { marginTop: spacing.xs, marginBottom: spacing.md },
    submit: { marginTop: spacing.md, marginBottom: spacing.sm },
    success: { alignItems: 'center', gap: spacing.smd },
    checkCircle: {
      width: 72,
      height: 72,
      borderRadius: 36,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: spacing.sm,
    },
    center: { textAlign: 'center' },
    actions: { alignSelf: 'stretch', gap: spacing.smd, marginTop: spacing.md },
  });
}
