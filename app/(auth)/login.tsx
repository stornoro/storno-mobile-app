import React, { useState, useEffect, useMemo } from 'react';
import { View, StyleSheet, Platform } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import { showToast, showActionSheet } from '../../src/utils/feedback';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { AppLogo } from '../../src/components/ui/AppLogo';
import { useTranslation } from 'react-i18next';
import * as LocalAuthentication from 'expo-local-authentication';
import { useAuthStore } from '../../src/stores/authStore';
import { useSettingsStore } from '../../src/stores/settingsStore';
import { authApi } from '../../src/api/auth';
import { storage } from '../../src/utils/storage';
import { DEFAULT_SERVER_HOST, STORAGE_KEYS } from '../../src/utils/constants';
import { useTheme } from '../../src/hooks/useTheme';
import { useGoogleSignIn } from '../../src/hooks/useGoogleSignIn';
import { useAppleSignIn } from '../../src/hooks/useAppleSignIn';
import { usePasskey } from '../../src/hooks/usePasskey';
import { Button, TextField, ThemedText } from '../../src/components/ui';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function LoginScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const theme = useTheme();
  const login = useAuthStore((s) => s.login);
  const { serverHost, setServerHost, resetServerHost, biometricEnabled } = useSettingsStore();
  const { signIn: googleSignIn, loading: googleLoading, isAvailable: googleAvailable } = useGoogleSignIn();
  const { signIn: appleSignIn, loading: appleLoading, isAvailable: appleAvailable } = useAppleSignIn();
  const { authenticate: passkeyAuth, isSupported: passkeyIsSupported, loading: passkeyLoading } = usePasskey();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [biometricAvailable, setBiometricAvailable] = useState(false);
  const [biometricType, setBiometricType] = useState<string>('Biometric');
  const [passkeySupported, setPasskeySupported] = useState(false);

  // Validation — only show after first blur
  const [emailTouched, setEmailTouched] = useState(false);
  const [passwordTouched, setPasswordTouched] = useState(false);

  const emailError = emailTouched && email.length > 0 && !EMAIL_REGEX.test(email)
    ? t('auth.emailInvalid')
    : emailTouched && email.length === 0
    ? t('auth.emailRequired')
    : '';
  const passwordError = passwordTouched && password.length === 0
    ? t('auth.passwordRequired')
    : '';

  // Server config
  const [showServerConfig, setShowServerConfig] = useState(false);
  const [serverUrl, setServerUrl] = useState(serverHost ?? '');
  const [testing, setTesting] = useState(false);

  const currentServer = serverHost ?? DEFAULT_SERVER_HOST;
  const displayServer = currentServer.replace(/^https?:\/\//, '');

  const s = useMemo(() => createStyles(theme), [theme]);

  useEffect(() => {
    checkBiometricAndAutoPrompt();
    passkeyIsSupported().then(setPasskeySupported);
  }, []);

  async function checkBiometricAndAutoPrompt() {
    const compatible = await LocalAuthentication.hasHardwareAsync();
    const enrolled = await LocalAuthentication.isEnrolledAsync();
    const available = compatible && enrolled;
    setBiometricAvailable(available);

    const types = await LocalAuthentication.supportedAuthenticationTypesAsync();
    if (types.includes(LocalAuthentication.AuthenticationType.FACIAL_RECOGNITION)) {
      setBiometricType('Face ID');
    } else if (types.includes(LocalAuthentication.AuthenticationType.FINGERPRINT)) {
      setBiometricType('Touch ID');
    }

    if (available && biometricEnabled) {
      const hasToken = await storage.get(STORAGE_KEYS.ACCESS_TOKEN);
      if (hasToken) {
        handleBiometricLogin();
      }
    }
  }

  async function handleBiometricLogin() {
    const result = await LocalAuthentication.authenticateAsync({
      promptMessage: t('auth.biometricLogin', { type: biometricType }),
      cancelLabel: t('auth.biometricUsePassword'),
      disableDeviceFallback: false,
    });

    if (result.success) {
      await useAuthStore.getState().init();
    }
  }

  const handleLogin = async () => {
    setEmailTouched(true);
    setPasswordTouched(true);
    if (!email.trim() || !EMAIL_REGEX.test(email.trim()) || !password.trim()) return;
    setLoading(true);
    try {
      const result = await login(email.trim(), password);
      if (result === 'mfa_required') {
        router.push('/(auth)/mfa-verify');
      }
    } catch (err: any) {
      const code = err?.response?.data?.code;
      const msg = err?.response?.data?.message;

      if (code === 'account_inactive') {
        showToast.error(t('auth.loginTitle'), err?.response?.data?.error || t('auth.accountInactive'));
      } else if (code === 'email_not_confirmed' || msg === 'login.mail.not_confirmed') {
        showActionSheet({
          title: t('auth.emailNotVerified'),
          message: t('auth.emailNotVerifiedDesc'),
          actions: [
            {
              label: t('auth.resendConfirmation'),
              icon: 'send-outline',
              onPress: () => router.push({ pathname: '/(auth)/confirm-email', params: { email: email.trim() } }),
            },
          ],
          cancelLabel: t('common.ok'),
        });
      } else {
        showToast.error(t('auth.loginTitle'), t('auth.loginError'));
      }
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    if (!googleAvailable) {
      showToast.warning(t('auth.loginTitle'), t('auth.nativeBuildRequired'));
      return;
    }
    try {
      await googleSignIn();
    } catch {
      showToast.error(t('auth.loginTitle'), t('auth.googleError'));
    }
  };

  const handleAppleSignIn = async () => {
    try {
      await appleSignIn();
    } catch {
      showToast.error(t('auth.loginTitle'), t('auth.appleError'));
    }
  };

  const handlePasskeyLogin = async () => {
    if (!passkeySupported) {
      showToast.warning(t('auth.loginTitle'), t('auth.nativeBuildRequired'));
      return;
    }
    try {
      await passkeyAuth();
    } catch {
      showToast.error(t('auth.loginTitle'), t('auth.passkeyError'));
    }
  };

  const handleTestConnection = async () => {
    if (!serverUrl.trim()) return;
    setTesting(true);
    try {
      await authApi.testConnection(serverUrl.trim());
      showToast.success(t('settings.serverUrl'), t('settings.connectionSuccess'));
    } catch {
      showToast.error(t('settings.serverUrl'), t('settings.connectionError'));
    } finally {
      setTesting(false);
    }
  };

  const handleSaveServer = async () => {
    const url = serverUrl.trim();
    if (!url) return;
    try {
      new URL(url);
    } catch {
      showToast.error(t('settings.serverUrl'), t('validation.invalidUrl'));
      return;
    }
    if (!__DEV__ && !url.startsWith('https://')) {
      showToast.error(t('settings.serverUrl'), t('validation.httpsRequired'));
      return;
    }
    await setServerHost(url);
    setShowServerConfig(false);
  };

  const handleResetServer = async () => {
    await resetServerHost();
    setServerUrl('');
    setShowServerConfig(false);
  };

  const showBiometricButton = biometricAvailable && biometricEnabled;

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
          <AppLogo size="lg" />
          <ThemedText variant="title" style={s.brandName}>Storno.ro</ThemedText>
          <ThemedText variant="secondary">{t('app.tagline')}</ThemedText>
        </View>

        <View style={s.form}>
          <ThemedText variant="title" style={s.formTitle}>{t('auth.loginTitle')}</ThemedText>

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

          <TextField
            style={s.field}
            label={t('auth.password')}
            value={password}
            onChangeText={setPassword}
            placeholder="••••••••"
            leadingIcon="lock-closed-outline"
            secureToggle
            showLabel={t('auth.showPassword')}
            hideLabel={t('auth.hidePassword')}
            autoComplete="password"
            error={passwordError || undefined}
            onBlur={() => setPasswordTouched(true)}
          />

          <View style={s.forgotRow}>
            <Button
              title={t('auth.forgotPassword')}
              variant="ghost"
              size="sm"
              onPress={() => router.push('/(auth)/forgot-password')}
            />
          </View>

          <Button
            title={t('auth.login')}
            onPress={handleLogin}
            loading={loading}
            fullWidth
            style={s.primary}
          />

          <View style={s.divider}>
            <View style={s.dividerLine} />
            <ThemedText variant="groupLabel">{t('auth.orDivider')}</ThemedText>
            <View style={s.dividerLine} />
          </View>

          <View style={s.alternatives}>
            {/* Google & Apple sign-in are hidden on iOS per App Store guideline 3.1.1 */}
            {Platform.OS !== 'ios' && (
              <>
                <Button
                  title={t('auth.continueWithGoogle')}
                  variant="secondary"
                  icon="logo-google"
                  onPress={handleGoogleSignIn}
                  loading={googleLoading}
                  fullWidth
                />
                <Button
                  title={t('auth.continueWithApple')}
                  variant="secondary"
                  icon="logo-apple"
                  onPress={handleAppleSignIn}
                  loading={appleLoading}
                  fullWidth
                />
              </>
            )}

            <Button
              title={t('auth.loginWithPasskey')}
              variant="secondary"
              icon="key-outline"
              onPress={handlePasskeyLogin}
              loading={passkeyLoading}
              fullWidth
            />

            {showBiometricButton && (
              <Button
                title={t('auth.biometricLogin', { type: biometricType })}
                variant="secondary"
                icon={biometricType === 'Face ID' ? 'scan-outline' : 'finger-print-outline'}
                onPress={handleBiometricLogin}
                fullWidth
              />
            )}
          </View>

          {/* Register link is hidden on iOS per App Store guideline 3.1.1 */}
          {Platform.OS !== 'ios' && (
            <View style={s.footer}>
              <ThemedText variant="secondary">{t('auth.noAccount')}</ThemedText>
              <Button
                title={t('auth.registerNow')}
                variant="ghost"
                size="sm"
                onPress={() => router.push('/(auth)/register')}
              />
            </View>
          )}
        </View>

        <View style={s.serverArea}>
          <Button
            title={`${t('settings.server')}: ${displayServer}`}
            variant="ghost"
            size="sm"
            icon={showServerConfig ? 'chevron-up' : 'chevron-down'}
            onPress={() => setShowServerConfig(!showServerConfig)}
          />

          {showServerConfig && (
            <View style={s.serverConfig}>
              <TextField
                label={t('settings.serverUrl')}
                value={serverUrl}
                onChangeText={setServerUrl}
                accessibilityLabel={t('settings.server')}
                placeholder="https://myserver.com"
                leadingIcon="globe-outline"
                keyboardType="url"
                autoCapitalize="none"
                autoCorrect={false}
              />
              <Button
                title={testing ? t('settings.testing') : t('settings.testConnection')}
                variant="ghost"
                size="sm"
                icon="flash-outline"
                onPress={handleTestConnection}
                disabled={testing || !serverUrl.trim()}
                style={s.serverTest}
              />
              <View style={s.serverButtons}>
                <Button title={t('common.save')} onPress={handleSaveServer} style={s.flex} />
                <Button title={t('common.reset')} variant="secondary" onPress={handleResetServer} style={s.flex} />
              </View>
            </View>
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
    scrollContent: {
      flexGrow: 1,
      justifyContent: 'center',
      paddingVertical: spacing.xl,
    },
    brand: { alignItems: 'center', marginBottom: spacing.lg, gap: spacing.xs },
    brandName: { marginTop: spacing.sm },
    form: { marginHorizontal: spacing.lg },
    formTitle: { marginBottom: spacing.md },
    field: { marginTop: spacing.md },
    forgotRow: { alignItems: 'flex-end', marginTop: spacing.xs },
    primary: { marginTop: spacing.sm },
    divider: {
      flexDirection: 'row',
      alignItems: 'center',
      marginVertical: spacing.lg,
      gap: spacing.sm,
    },
    dividerLine: { flex: 1, height: StyleSheet.hairlineWidth, backgroundColor: colors.separator },
    alternatives: { gap: spacing.smd },
    footer: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      marginTop: spacing.md,
    },
    serverArea: { alignItems: 'center', marginTop: spacing.lg },
    serverConfig: {
      alignSelf: 'stretch',
      marginHorizontal: spacing.lg,
      marginTop: spacing.sm,
    },
    serverTest: { alignSelf: 'flex-start', marginTop: spacing.xs },
    serverButtons: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.sm },
    flex: { flex: 1 },
  });
}
