import React, { useState, useMemo } from 'react';
import { View, StyleSheet, Platform } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { AppLogo } from '../../src/components/ui/AppLogo';
import { useTranslation } from 'react-i18next';
import { useAuthStore } from '../../src/stores/authStore';
import { useTheme } from '../../src/hooks/useTheme';
import { useGoogleSignIn } from '../../src/hooks/useGoogleSignIn';
import { useAppleSignIn } from '../../src/hooks/useAppleSignIn';
import { Button, ListRow, Section, TextField, ThemedText } from '../../src/components/ui';
import { showToast } from '../../src/utils/feedback';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function getPasswordStrength(pw: string): 0 | 1 | 2 | 3 {
  if (pw.length === 0) return 0;
  if (pw.length < 6) return 1;
  if (pw.length < 10) return 2;
  return 3;
}

export default function RegisterScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const theme = useTheme();

  // Block registration on iOS per App Store guideline 3.1.1
  if (Platform.OS === 'ios') {
    router.replace('/(auth)/login');
    return null;
  }
  const register = useAuthStore((s) => s.register);
  const { signIn: googleSignIn, loading: googleLoading, isAvailable: googleAvailable } = useGoogleSignIn();
  const { signIn: appleSignIn, loading: appleLoading, isAvailable: appleAvailable } = useAppleSignIn();

  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  // Touched states for validation
  const [firstNameTouched, setFirstNameTouched] = useState(false);
  const [lastNameTouched, setLastNameTouched] = useState(false);
  const [emailTouched, setEmailTouched] = useState(false);
  const [passwordTouched, setPasswordTouched] = useState(false);
  const [confirmTouched, setConfirmTouched] = useState(false);

  const passwordStrength = getPasswordStrength(password);
  const passwordsMatch = confirmPassword.length > 0 && password === confirmPassword;

  // Validation errors
  const firstNameError = firstNameTouched && !firstName.trim() ? t('auth.firstNameRequired') : '';
  const lastNameError = lastNameTouched && !lastName.trim() ? t('auth.lastNameRequired') : '';
  const emailError = emailTouched && email.length > 0 && !EMAIL_REGEX.test(email)
    ? t('auth.emailInvalid')
    : emailTouched && !email.trim()
    ? t('auth.emailRequired')
    : '';
  const passwordError = passwordTouched && password.length > 0 && password.length < 6
    ? t('validation.passwordMin')
    : passwordTouched && !password
    ? t('auth.passwordRequired')
    : '';
  const confirmError = confirmTouched && confirmPassword.length > 0 && password !== confirmPassword
    ? t('validation.passwordMismatch')
    : confirmTouched && !confirmPassword
    ? t('auth.confirmPasswordLabel')
    : '';

  const strengthConfig = useMemo(() => ({
    1: { label: t('auth.passwordWeak'), color: theme.colors.error, width: '33%' as const },
    2: { label: t('auth.passwordMedium'), color: theme.colors.warning, width: '66%' as const },
    3: { label: t('auth.passwordStrong'), color: theme.colors.success, width: '100%' as const },
  }), [theme.colors, t]);

  const s = useMemo(() => createStyles(theme), [theme]);

  const touchAll = () => {
    setFirstNameTouched(true);
    setLastNameTouched(true);
    setEmailTouched(true);
    setPasswordTouched(true);
    setConfirmTouched(true);
  };

  const handleGoogleSignIn = async () => {
    if (!googleAvailable) {
      showToast.warning(t('auth.registerTitle'), t('auth.nativeBuildRequired'));
      return;
    }
    try {
      await googleSignIn();
    } catch {
      showToast.error(t('auth.registerTitle'), t('auth.googleError'));
    }
  };

  const handleAppleSignIn = async () => {
    try {
      await appleSignIn();
    } catch {
      showToast.error(t('auth.registerTitle'), t('auth.appleError'));
    }
  };

  const handleRegister = async () => {
    touchAll();
    if (!firstName.trim() || !lastName.trim() || !email.trim() || !password.trim()) return;
    if (!EMAIL_REGEX.test(email.trim())) return;
    if (password !== confirmPassword) {
      showToast.error(t('auth.registerTitle'), t('validation.passwordMismatch'));
      return;
    }
    if (password.length < 6) {
      showToast.error(t('auth.registerTitle'), t('validation.passwordMin'));
      return;
    }

    setLoading(true);
    try {
      await register(email.trim(), password, firstName.trim(), lastName.trim());
      router.replace({ pathname: '/(auth)/confirm-email', params: { email: email.trim() } });
    } catch (err: any) {
      const status = err?.response?.status;
      if (status === 409) {
        showToast.error(t('auth.registerTitle'), t('auth.emailAlreadyExists'));
      } else if (status === 429) {
        showToast.error(t('auth.registerTitle'), t('auth.tooManyAttempts'));
      } else {
        showToast.error(t('auth.registerTitle'), t('auth.registerError'));
      }
    } finally {
      setLoading(false);
    }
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
        </View>

        <View style={s.form}>
          <ThemedText variant="title" style={s.formTitle}>{t('auth.registerTitle')}</ThemedText>

          <View style={s.alternatives}>
            <Button
              title={t('auth.continueWithGoogle')}
              variant="secondary"
              icon="logo-google"
              onPress={handleGoogleSignIn}
              loading={googleLoading}
              fullWidth
            />
            {appleAvailable && (
              <Button
                title={t('auth.continueWithApple')}
                variant="secondary"
                icon="logo-apple"
                onPress={handleAppleSignIn}
                loading={appleLoading}
                fullWidth
              />
            )}
          </View>

          <View style={s.divider}>
            <View style={s.dividerLine} />
            <ThemedText variant="groupLabel">{t('auth.orDivider')}</ThemedText>
            <View style={s.dividerLine} />
          </View>

          <View style={s.nameRow}>
            <TextField
              style={s.flex}
              label={t('auth.firstName')}
              value={firstName}
              onChangeText={setFirstName}
              placeholder="Ion"
              autoComplete="given-name"
              error={firstNameError || undefined}
              onBlur={() => setFirstNameTouched(true)}
            />
            <TextField
              style={s.flex}
              label={t('auth.lastName')}
              value={lastName}
              onChangeText={setLastName}
              placeholder="Popescu"
              autoComplete="family-name"
              error={lastNameError || undefined}
              onBlur={() => setLastNameTouched(true)}
            />
          </View>

          <TextField
            style={s.field}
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

          <TextField
            style={s.field}
            label={t('auth.password')}
            value={password}
            onChangeText={setPassword}
            placeholder={t('validation.passwordMin')}
            leadingIcon="lock-closed-outline"
            secureToggle
            showLabel={t('auth.showPassword')}
            hideLabel={t('auth.hidePassword')}
            autoComplete="new-password"
            error={passwordError || undefined}
            onBlur={() => setPasswordTouched(true)}
          />

          {password.length > 0 && passwordStrength > 0 && (() => {
            const cfg = strengthConfig[passwordStrength as 1 | 2 | 3];
            return (
              <View style={s.strengthContainer}>
                <View style={s.strengthTrack}>
                  <View style={[s.strengthBar, { backgroundColor: cfg.color, width: cfg.width }]} />
                </View>
                <ThemedText variant="footnote" style={{ color: cfg.color }}>{cfg.label}</ThemedText>
              </View>
            );
          })()}

          <TextField
            style={s.field}
            label={t('auth.confirmPassword')}
            value={confirmPassword}
            onChangeText={setConfirmPassword}
            placeholder={t('auth.confirmPasswordLabel')}
            leadingIcon={passwordsMatch ? 'checkmark-circle' : 'lock-closed-outline'}
            secureToggle
            showLabel={t('auth.showPassword')}
            hideLabel={t('auth.hidePassword')}
            error={confirmError || undefined}
            onBlur={() => setConfirmTouched(true)}
          />

          <Button
            title={t('auth.register')}
            onPress={handleRegister}
            loading={loading}
            fullWidth
            style={s.primary}
          />

          <View style={s.footer}>
            <ThemedText variant="secondary">{t('auth.hasAccount')}</ThemedText>
            <Button title={t('auth.loginNow')} variant="ghost" size="sm" onPress={() => router.back()} />
          </View>
        </View>

        <View style={s.benefits}>
          <Section>
            <ListRow
              title={t('auth.benefitAnafSync')}
              leading={<Ionicons name="sync-outline" size={20} color={theme.colors.primaryText} />}
            />
            <ListRow
              title={t('auth.benefitReports')}
              leading={<Ionicons name="stats-chart-outline" size={20} color={theme.colors.primaryText} />}
            />
            <ListRow
              title={t('auth.benefitNotifications')}
              leading={<Ionicons name="notifications-outline" size={20} color={theme.colors.primaryText} />}
            />
          </Section>
        </View>
      </KeyboardAwareScrollView>
    </SafeAreaView>
  );
}

function createStyles({ colors, spacing }: ReturnType<typeof useTheme>) {
  return StyleSheet.create({
    safe: { flex: 1, backgroundColor: colors.groupedBackground },
    container: { flex: 1 },
    scrollContent: { flexGrow: 1, paddingVertical: spacing.lg },
    brand: { alignItems: 'center', marginBottom: spacing.md },
    brandName: { marginTop: spacing.sm },
    form: { marginHorizontal: spacing.lg },
    formTitle: { marginBottom: spacing.md },
    alternatives: { gap: spacing.smd },
    divider: { flexDirection: 'row', alignItems: 'center', marginVertical: spacing.lg, gap: spacing.sm },
    dividerLine: { flex: 1, height: StyleSheet.hairlineWidth, backgroundColor: colors.separator },
    nameRow: { flexDirection: 'row', gap: spacing.smd },
    flex: { flex: 1 },
    field: { marginTop: spacing.md },
    strengthContainer: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginTop: spacing.sm },
    strengthTrack: {
      flex: 1,
      height: 4,
      borderRadius: 2,
      backgroundColor: colors.separator,
      overflow: 'hidden',
    },
    strengthBar: { height: 4, borderRadius: 2 },
    primary: { marginTop: spacing.lg },
    footer: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginTop: spacing.md },
    benefits: { marginHorizontal: spacing.lg, marginTop: spacing.md },
  });
}
