import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { View, StyleSheet } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import { showToast } from '../../src/utils/feedback';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { AppLogo } from '../../src/components/ui/AppLogo';
import { useTranslation } from 'react-i18next';
import { useAuthStore } from '../../src/stores/authStore';
import { useTheme } from '../../src/hooks/useTheme';
import { Button, SegmentedControl, TextField, ThemedText } from '../../src/components/ui';
import { authApi } from '../../src/api/auth';

let Passkey: any = null;
try {
  Passkey = require('react-native-passkeys')?.Passkey;
} catch {}

export default function MfaVerifyScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const theme = useTheme();
  const { mfaPending, mfaToken, mfaMethods, completeMfaLogin, completeMfaWithPasskey, clearMfa } = useAuthStore();

  const hasPasskey = mfaMethods.includes('passkey') && !!Passkey;
  const hasTotp = mfaMethods.includes('totp');
  const showBackupTab = mfaMethods.includes('backup_code');
  const hasEmailOtp = mfaMethods.includes('email_otp');

  const defaultTab = hasPasskey ? 'passkey' : hasTotp ? 'totp' : hasEmailOtp ? 'email_otp' : 'backup';
  const [activeTab, setActiveTab] = useState<'passkey' | 'totp' | 'backup' | 'email_otp'>(defaultTab);
  const [totpCode, setTotpCode] = useState('');
  const [backupCode, setBackupCode] = useState('');
  const [emailOtpCode, setEmailOtpCode] = useState('');
  const [emailOtpSent, setEmailOtpSent] = useState(false);
  const [emailOtpSending, setEmailOtpSending] = useState(false);
  const [emailOtpCooldown, setEmailOtpCooldown] = useState(0);
  const cooldownRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const [loading, setLoading] = useState(false);

  const s = useMemo(() => createStyles(theme), [theme]);

  useEffect(() => {
    if (!mfaPending) {
      router.replace('/(auth)/login');
    }
  }, [mfaPending]);

  const handleVerifyPasskey = useCallback(async () => {
    if (!mfaToken || !Passkey) return;
    setLoading(true);
    try {
      const { data: options } = await authApi.mfaPasskeyOptions(mfaToken);

      const result = await Passkey.get({
        rpId: options.rpId,
        challenge: options.challenge,
        timeout: options.timeout,
        userVerification: options.userVerification || 'preferred',
        allowCredentials: options.allowCredentials || [],
      });

      // Convert base64url to standard base64 for server
      const toBase64url = (b64: string) =>
        b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '');

      const credential = {
        id: toBase64url(result.id),
        rawId: toBase64url(result.rawId),
        type: result.type || 'public-key',
        response: {
          clientDataJSON: toBase64url(result.response.clientDataJSON),
          authenticatorData: toBase64url(result.response.authenticatorData),
          signature: toBase64url(result.response.signature),
          userHandle: result.response.userHandle
            ? toBase64url(result.response.userHandle)
            : null,
        },
      };

      await completeMfaWithPasskey(credential);
    } catch {
      showToast.error(t('auth.mfaTitle'), t('auth.mfaPasskeyRetry'));
    } finally {
      setLoading(false);
    }
  }, [mfaToken, completeMfaWithPasskey, t]);

  // Auto-trigger passkey on mount
  useEffect(() => {
    if (hasPasskey && mfaPending && mfaToken) {
      handleVerifyPasskey();
    }
  }, []);

  // Auto-send email OTP when it's the primary method (no TOTP/passkey available)
  useEffect(() => {
    if (!hasPasskey && !hasTotp && hasEmailOtp && mfaPending && mfaToken) {
      handleSendEmailOtp();
    }
  }, []);

  const handleVerifyTotp = async () => {
    if (totpCode.length !== 6) return;
    setLoading(true);
    try {
      await completeMfaLogin(totpCode, 'totp');
    } catch {
      setTotpCode('');
      showToast.error(t('auth.mfaTitle'), t('auth.mfaInvalidCode'));
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyBackup = async () => {
    if (backupCode.length < 8) return;
    setLoading(true);
    try {
      await completeMfaLogin(backupCode, 'backup');
    } catch {
      setBackupCode('');
      showToast.error(t('auth.mfaTitle'), t('auth.mfaInvalidCode'));
    } finally {
      setLoading(false);
    }
  };

  const startCooldown = useCallback(() => {
    setEmailOtpCooldown(60);
    if (cooldownRef.current) clearInterval(cooldownRef.current);
    cooldownRef.current = setInterval(() => {
      setEmailOtpCooldown((prev) => {
        if (prev <= 1) {
          if (cooldownRef.current) clearInterval(cooldownRef.current);
          cooldownRef.current = null;
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  }, []);

  useEffect(() => {
    return () => {
      if (cooldownRef.current) clearInterval(cooldownRef.current);
    };
  }, []);

  const handleSendEmailOtp = async () => {
    if (!mfaToken) return;
    setEmailOtpSending(true);
    try {
      await authApi.sendMfaEmailOtp(mfaToken);
      setEmailOtpSent(true);
      startCooldown();
    } catch {
      showToast.error(t('auth.mfaTitle'), t('auth.mfaInvalidCode'));
    } finally {
      setEmailOtpSending(false);
    }
  };

  const handleVerifyEmailOtp = async () => {
    if (emailOtpCode.length !== 6) return;
    setLoading(true);
    try {
      await completeMfaLogin(emailOtpCode, 'email_otp');
    } catch {
      setEmailOtpCode('');
      showToast.error(t('auth.mfaTitle'), t('auth.mfaInvalidCode'));
    } finally {
      setLoading(false);
    }
  };

  const handleBackToLogin = () => {
    clearMfa();
    router.replace('/(auth)/login');
  };

  const tabItems = useMemo(() => {
    const items: { key: 'passkey' | 'totp' | 'backup' | 'email_otp'; label: string }[] = [];
    if (hasPasskey) items.push({ key: 'passkey', label: t('auth.mfaPasskeyTab') });
    if (hasTotp) items.push({ key: 'totp', label: t('auth.mfaTotpTab') });
    if (showBackupTab) items.push({ key: 'backup', label: t('auth.mfaBackupTab') });
    if (hasEmailOtp) items.push({ key: 'email_otp', label: t('auth.mfaEmailOtpTab') });
    return items;
  }, [hasPasskey, hasTotp, showBackupTab, hasEmailOtp, t]);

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
        </View>

        <View style={s.form}>
          <View style={[s.headerIcon, { backgroundColor: theme.colors.primaryTint }]}>
            <Ionicons name="shield-checkmark-outline" size={32} color={theme.colors.onPrimaryTint} />
          </View>
          <ThemedText variant="title" style={s.center}>{t('auth.mfaTitle')}</ThemedText>
          <ThemedText variant="secondary" style={s.center}>{t('auth.mfaDescription')}</ThemedText>

          {tabItems.length > 1 && (
            <SegmentedControl
              options={tabItems.map(({ key, label }) => ({ value: key, label }))}
              value={activeTab}
              onChange={setActiveTab}
              style={s.tabs}
            />
          )}

          {activeTab === 'passkey' && (
            <>
              <View style={s.prompt}>
                <Ionicons name="finger-print-outline" size={48} color={theme.colors.textSecondary} />
                <ThemedText variant="secondary" style={s.center}>{t('auth.mfaPasskeyPrompt')}</ThemedText>
              </View>
              <Button
                title={t('auth.mfaPasskeyVerify')}
                onPress={handleVerifyPasskey}
                loading={loading}
                fullWidth
              />
            </>
          )}

          {activeTab === 'totp' && (
            <>
              <TextField
                value={totpCode}
                onChangeText={(text) => setTotpCode(text.replace(/[^0-9]/g, ''))}
                accessibilityLabel={t('auth.mfaTotpPlaceholder')}
                placeholder={t('auth.mfaTotpPlaceholder')}
                keyboardType="number-pad"
                maxLength={6}
                autoFocus={!hasPasskey}
                textContentType="oneTimeCode"
                onSubmitEditing={handleVerifyTotp}
              />
              <Button
                title={t('auth.mfaVerify')}
                onPress={handleVerifyTotp}
                loading={loading}
                disabled={totpCode.length !== 6}
                fullWidth
                style={s.primary}
              />
            </>
          )}

          {activeTab === 'backup' && (
            <>
              <TextField
                value={backupCode}
                onChangeText={setBackupCode}
                accessibilityLabel={t('auth.mfaBackupPlaceholder')}
                placeholder={t('auth.mfaBackupPlaceholder')}
                maxLength={9}
                autoFocus
                autoCapitalize="none"
                onSubmitEditing={handleVerifyBackup}
              />
              <Button
                title={t('auth.mfaVerify')}
                onPress={handleVerifyBackup}
                loading={loading}
                disabled={backupCode.length < 8}
                fullWidth
                style={s.primary}
              />
            </>
          )}

          {activeTab === 'email_otp' && (
            <>
              {!emailOtpSent ? (
                <>
                  <View style={s.prompt}>
                    <Ionicons name="mail-outline" size={48} color={theme.colors.textSecondary} />
                    <ThemedText variant="secondary" style={s.center}>{t('auth.mfaEmailOtpPrompt')}</ThemedText>
                  </View>
                  <Button
                    title={t('auth.mfaEmailOtpSend')}
                    onPress={handleSendEmailOtp}
                    loading={emailOtpSending}
                    fullWidth
                  />
                </>
              ) : (
                <>
                  <View style={s.prompt}>
                    <Ionicons name="mail-open-outline" size={40} color={theme.colors.primaryText} />
                    <ThemedText variant="secondary" style={s.center}>{t('auth.mfaEmailOtpSent')}</ThemedText>
                  </View>

                  <TextField
                    value={emailOtpCode}
                    onChangeText={(text) => setEmailOtpCode(text.replace(/[^0-9]/g, ''))}
                    accessibilityLabel={t('auth.mfaEmailOtpPlaceholder')}
                    placeholder={t('auth.mfaEmailOtpPlaceholder')}
                    keyboardType="number-pad"
                    maxLength={6}
                    autoFocus
                    textContentType="oneTimeCode"
                    onSubmitEditing={handleVerifyEmailOtp}
                  />
                  <Button
                    title={t('auth.mfaVerify')}
                    onPress={handleVerifyEmailOtp}
                    loading={loading}
                    disabled={emailOtpCode.length !== 6}
                    fullWidth
                    style={s.primary}
                  />
                  <Button
                    title={emailOtpCooldown > 0
                      ? t('auth.mfaEmailOtpCooldown', { seconds: emailOtpCooldown })
                      : t('auth.mfaEmailOtpResend')}
                    variant="ghost"
                    onPress={handleSendEmailOtp}
                    loading={emailOtpSending}
                    disabled={emailOtpCooldown > 0}
                    fullWidth
                  />
                </>
              )}
            </>
          )}

          <Button
            title={t('auth.mfaBackToLogin')}
            variant="ghost"
            icon="arrow-back"
            onPress={handleBackToLogin}
            fullWidth
            style={s.back}
          />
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
    form: { marginHorizontal: spacing.lg, gap: spacing.smd },
    headerIcon: {
      width: 72,
      height: 72,
      borderRadius: 36,
      alignItems: 'center',
      justifyContent: 'center',
      alignSelf: 'center',
    },
    center: { textAlign: 'center' },
    tabs: { marginVertical: spacing.sm },
    prompt: { alignItems: 'center', gap: spacing.smd, paddingVertical: spacing.md },
    primary: { marginTop: spacing.xs },
    back: { marginTop: spacing.sm },
  });
}
