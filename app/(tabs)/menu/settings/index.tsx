import React, { useState, useEffect } from 'react';
import { View, ScrollView, StyleSheet, Linking } from 'react-native';
import { Switch } from '../../../../src/components/ui/Switch';
import { showToast, confirm, showActionSheet } from '../../../../src/utils/feedback';
import { prompt } from '../../../../src/components/ui/PromptDialog';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import * as LocalAuthentication from 'expo-local-authentication';
import Constants from 'expo-constants';
import { useAuthStore } from '../../../../src/stores/authStore';
import { useCompanyStore } from '../../../../src/stores/companyStore';
import { useStepUpMfa } from '../../../../src/hooks/useStepUpMfa';
import { usePermissions } from '../../../../src/hooks/usePermissions';
import { P } from '../../../../src/utils/permissions';
import { useSettingsStore, type ThemePreference } from '../../../../src/stores/settingsStore';
import client from '../../../../src/api/client';
import { authApi } from '../../../../src/api/auth';
import { passkeyApi } from '../../../../src/api/passkey';
import { DEFAULT_SERVER_HOST } from '../../../../src/utils/constants';
import { SUPPORTED_LANGUAGES } from '../../../../src/i18n';
import { spacing } from '../../../../src/theme';
import { Button, ListRow, Section, TextField, ThemedText } from '../../../../src/components/ui';
import { Icon } from '../../../../src/components/ui/Icon';
import { useTheme } from '../../../../src/hooks/useTheme';

const THEME_OPTIONS: ThemePreference[] = ['system', 'light', 'dark'];

export default function SettingsScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { colors } = useTheme();
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);
  const { can } = usePermissions();
  // a person-type company has no series, VAT rates or email templates to configure
  const isIndividual = useCompanyStore((st) => !!st.currentCompany()?.isIndividual);
  const {
    serverHost,
    setServerHost,
    resetServerHost,
    biometricEnabled,
    setBiometricEnabled,
    notificationsEnabled,
    setNotificationsEnabled,
    language,
    setLanguage,
    themePreference,
    setThemePreference,
  } = useSettingsStore();

  const [showServerEditor, setShowServerEditor] = useState(false);
  const [serverUrl, setServerUrl] = useState(serverHost ?? '');
  const [testing, setTesting] = useState(false);
  const [biometricAvailable, setBiometricAvailable] = useState(false);
  const [biometricType, setBiometricType] = useState<string>('Biometric');
  const [passkeyCount, setPasskeyCount] = useState<number | null>(null);
  const mfaEnabled = useAuthStore((s) => s.user?.mfaEnabled);
  const hasPassword = useAuthStore((s) => s.user?.hasPassword !== false);
  const passwordLocked = useAuthStore((s) => s.user?.passwordLocked === true);
  const stepUp = useStepUpMfa();

  const currentServer = serverHost ?? DEFAULT_SERVER_HOST;
  const displayServer = currentServer.replace(/^https?:\/\//, '');
  const isCustom = !!serverHost;

  const currentLanguageLabel = SUPPORTED_LANGUAGES.find((l) => l.code === language)?.label ?? 'Romana';

  const themeLabel =
    themePreference === 'light' ? t('settings.themeLight') :
    themePreference === 'dark' ? t('settings.themeDark') :
    t('settings.themeSystem');

  useEffect(() => {
    checkBiometric();
    passkeyApi.list().then(({ data }) => setPasskeyCount(data.length)).catch(() => {});
  }, []);

  async function checkBiometric() {
    const compatible = await LocalAuthentication.hasHardwareAsync();
    const enrolled = await LocalAuthentication.isEnrolledAsync();
    setBiometricAvailable(compatible && enrolled);

    const types = await LocalAuthentication.supportedAuthenticationTypesAsync();
    if (types.includes(LocalAuthentication.AuthenticationType.FACIAL_RECOGNITION)) {
      setBiometricType('Face ID');
    } else if (types.includes(LocalAuthentication.AuthenticationType.FINGERPRINT)) {
      setBiometricType('Touch ID');
    }
  }

  async function handleBiometricToggle(value: boolean) {
    if (value) {
      const result = await LocalAuthentication.authenticateAsync({
        promptMessage: t('settings.biometricConfirmIdentity'),
        cancelLabel: t('common.cancel'),
        disableDeviceFallback: false,
      });
      if (result.success) {
        setBiometricEnabled(true);
      }
    } else {
      setBiometricEnabled(false);
    }
  }

  function handleLanguagePick() {
    showActionSheet({
      title: t('settings.language'),
      actions: SUPPORTED_LANGUAGES.map((l) => ({
        label: l.label,
        icon: l.code === language ? 'checkmark-circle' : 'ellipse-outline',
        onPress: () => setLanguage(l.code),
      })),
    });
  }

  function handleThemePick() {
    const labels: Record<ThemePreference, string> = {
      system: t('settings.themeSystem'),
      light: t('settings.themeLight'),
      dark: t('settings.themeDark'),
    };
    showActionSheet({
      title: t('settings.appearance'),
      actions: THEME_OPTIONS.map((opt) => ({
        label: labels[opt],
        icon: opt === themePreference ? 'checkmark-circle' : 'ellipse-outline',
        onPress: () => setThemePreference(opt),
      })),
    });
  }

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
    if (await confirm({
      title: t('settings.server'),
      message: t('settings.serverChangeWarning'),
      confirmLabel: t('common.confirm'),
      destructive: false,
    })) {
      await setServerHost(url);
      logout();
    }
  };

  const handleResetServer = async () => {
    if (await confirm({
      title: t('settings.server'),
      message: t('settings.serverChangeWarning'),
      confirmLabel: t('common.confirm'),
      destructive: false,
    })) {
      await resetServerHost();
      setServerUrl('');
      logout();
    }
  };

  const handleDeleteAccount = async () => {
    const confirmed = await confirm({
      title: t('settings.deleteAccountTitle'),
      message: t('settings.deleteAccountMessage'),
      confirmLabel: t('settings.deleteAccountContinue'),
      destructive: true,
    });
    if (!confirmed) return;

    if (hasPassword) {
      const password = await prompt({
        title: t('settings.deleteAccountConfirmTitle'),
        message: t('settings.deleteAccountConfirmMessage'),
        placeholder: t('auth.password'),
        secure: true,
        destructive: true,
        confirmLabel: t('settings.deleteAccount'),
        validate: (v) => (v.trim() ? null : t('settings.deleteAccountPasswordRequired')),
      });
      if (password === null) return;
      try {
        await client.delete('/v1/me', { data: { password: password.trim() } });
        showToast.success(t('settings.deleteAccount'), t('settings.deleteAccountSuccess'));
        logout();
      } catch (err: any) {
        const message = err?.response?.data?.error ?? t('settings.deleteAccountError');
        showToast.error(t('common.error'), message);
      }
    } else {
      // Social-only user: use email OTP step-up verification
      try {
        const needed = await stepUp.requestChallenge();
        if (!needed) {
          showToast.error(t('common.error'), t('settings.deleteAccountError'));
          return;
        }
        const sent = await stepUp.sendEmailOtp();
        if (!sent) {
          showToast.error(t('common.error'), t('settings.deleteAccountError'));
          return;
        }
        const code = await prompt({
          title: t('auth.mfaEmailOtpTab'),
          message: t('auth.mfaEmailOtpSent'),
          keyboardType: 'number-pad',
          destructive: true,
          confirmLabel: t('settings.deleteAccount'),
          validate: (v) => (v.trim().length === 6 ? null : t('auth.mfaInvalidCode')),
        });
        if (code === null) return;
        const verified = await stepUp.verifyWithEmailOtp(code.trim());
        if (!verified || !stepUp.verificationToken) {
          showToast.error(t('common.error'), t('auth.mfaInvalidCode'));
          return;
        }
        try {
          await client.delete('/v1/me', { data: { verificationToken: stepUp.verificationToken } });
          showToast.success(t('settings.deleteAccount'), t('settings.deleteAccountSuccess'));
          logout();
        } catch (err: any) {
          const message = err?.response?.data?.error ?? t('settings.deleteAccountError');
          showToast.error(t('common.error'), message);
        }
      } catch {
        showToast.error(t('common.error'), t('settings.deleteAccountError'));
      }
    }
  };

  const icon = (name: React.ComponentProps<typeof Icon>['name']) => <Icon name={name} size={20} color={colors.textSecondary} />;
  const ICON_INSET = 52;
  const link = (url: string) => () => {
    Linking.openURL(url).catch(() => showToast.error(t('common.error')));
  };

  const go = (route: string) => () => router.push(route as any);
  const row = (name: React.ComponentProps<typeof Icon>['name'], title: string, route: string) => (
    <ListRow key={route} leading={icon(name)} title={title} chevron onPress={go(route)} />
  );
  // Rows that depend on a permission are built first, so a group with none of them is not drawn.
  const companyRows = [
    can(P.SETTINGS_VIEW) && row('card-outline', t('menu.bankAccounts'), '/(tabs)/menu/bank-accounts'),
    !isIndividual && can(P.SERIES_VIEW) && row('list-outline', t('menu.documentSeries'), '/(tabs)/menu/document-series'),
    !isIndividual && can(P.SETTINGS_VIEW) && row('calculator-outline', t('menu.vatRates'), '/(tabs)/menu/vat-rates'),
  ].filter(Boolean);
  const developerRows = [
    can(P.API_KEY_VIEW) && row('key-outline', t('menu.apiKeys'), '/(tabs)/menu/api-keys'),
    can(P.OAUTH2_APP_VIEW) && row('apps-outline', t('menu.oauth2Apps'), '/(tabs)/menu/oauth2-apps'),
    can(P.WEBHOOK_VIEW) && row('code-slash-outline', t('webhooks.title'), '/(tabs)/menu/settings/webhooks'),
  ].filter(Boolean);


  return (
    <ScrollView
      style={{ backgroundColor: colors.groupedBackground }}
      contentContainerStyle={styles.content}
      contentInsetAdjustmentBehavior="automatic"
    >
      <Section title={t('settings.account')} separatorInset={ICON_INSET}>
        <ListRow
          leading={icon('person-outline')}
          title={t('settings.profile.title')}
          value={`${user?.firstName ?? ''} ${user?.lastName ?? ''}`.trim()}
          chevron
          onPress={() => router.push('/(tabs)/menu/settings/profile')}
        />
        <ListRow
          leading={icon('language-outline')}
          title={t('settings.language')}
          value={currentLanguageLabel}
          chevron
          onPress={handleLanguagePick}
        />
        <ListRow
          leading={icon('color-palette-outline')}
          title={t('settings.appearance')}
          value={themeLabel}
          chevron
          onPress={handleThemePick}
        />
        <ListRow
          leading={icon('time-outline')}
          title={t('settings.timezone')}
          value={user?.timezone ?? 'Europe/Bucharest'}
        />
        <ListRow
          leading={icon('notifications-outline')}
          title={t('settings.notificationPreferences')}
          chevron
          onPress={go('/(tabs)/menu/settings/notifications')}
        />
        <ListRow
          leading={icon('calendar-outline')}
          title={t('calendarFeed.title')}
          chevron
          onPress={go('/(tabs)/menu/settings/calendar')}
        />
      </Section>

      <Section title={t('settings.security')} separatorInset={ICON_INSET}>
        {biometricAvailable ? (
          <ListRow
            leading={icon(biometricType === 'Face ID' ? 'scan-outline' : 'finger-print-outline')}
            title={biometricType}
            subtitle={t('settings.biometricDescription')}
            trailing={
              <Switch
                value={biometricEnabled}
                onValueChange={handleBiometricToggle}
                trackColor={{ false: colors.border, true: colors.primary }}
              />
            }
          />
        ) : (
          <ListRow
            leading={<Icon name="finger-print-outline" size={20} color={colors.textTertiary} />}
            title={t('settings.biometricUnavailable')}
            subtitle={t('settings.biometricUnavailableDesc')}
            style={{ opacity: 0.7 }}
          />
        )}
        {passwordLocked && (
          <ListRow
            leading={<Icon name="lock-closed-outline" size={20} color={colors.textTertiary} />}
            title={t('settings.signInLocked')}
            style={{ opacity: 0.7 }}
          />
        )}
        {!passwordLocked && (
          <ListRow
            leading={icon('finger-print-outline')}
            title={t('passkeys.title')}
            subtitle={
              passkeyCount !== null
                ? passkeyCount > 0
                  ? `${passkeyCount} ${t('passkeys.registered')}`
                  : t('passkeys.noPasskeys')
                : undefined
            }
            chevron
            onPress={() => router.push('/(tabs)/menu/settings/passkeys')}
          />
        )}
        {!passwordLocked && (
          <ListRow
            leading={icon('shield-checkmark-outline')}
            title={t('mfa.title')}
            value={mfaEnabled ? t('mfa.enabled') : t('mfa.disabled')}
            chevron
            onPress={() => router.push('/(tabs)/menu/settings/mfa')}
          />
        )}
        {!passwordLocked && (
          <ListRow
            leading={icon('key-outline')}
            title={t('settings.changePassword')}
            chevron
            onPress={link('https://storno.ro/reset-password')}
          />
        )}
      </Section>

      <Section title={t('settings.organizationGroup')} separatorInset={ICON_INSET}>
        <ListRow
          leading={icon('briefcase-outline')}
          title={t('menu.organization')}
          chevron
          onPress={go('/(tabs)/menu/settings/organization')}
        />
        {can(P.ORG_MANAGE_MEMBERS) && (
          <ListRow
            leading={icon('people-circle-outline')}
            title={t('menu.teamMembers')}
            chevron
            onPress={go('/(tabs)/menu/team')}
          />
        )}
      </Section>

      {companyRows.length > 0 && (
        <Section title={t('settings.companyGroup')} separatorInset={ICON_INSET}>
          {companyRows}
        </Section>
      )}

      {!isIndividual && can(P.EMAIL_TEMPLATE_VIEW) && (
        <Section title={t('settings.documentsGroup')} separatorInset={ICON_INSET}>
          <ListRow
            leading={icon('mail-outline')}
            title={t('menu.emailTemplates')}
            chevron
            onPress={go('/(tabs)/menu/email-templates')}
          />
        </Section>
      )}

      <Section title={t('settings.connectionsGroup')} separatorInset={ICON_INSET}>
        <ListRow
          leading={icon('document-text-outline')}
          title={t('einvoiceConfig.title')}
          chevron
          onPress={go('/(tabs)/menu/settings/einvoice-config')}
        />
        <ListRow
          leading={icon('create-outline')}
          title={t('remoteSigning.title')}
          chevron
          onPress={go('/(tabs)/menu/remote-signing')}
        />
      </Section>

      {developerRows.length > 0 && (
        <Section title={t('settings.developers')} separatorInset={ICON_INSET}>
          {developerRows}
        </Section>
      )}

      <Section title={t('settings.server')} separatorInset={ICON_INSET}>
        <ListRow
          leading={icon('server-outline')}
          title={t('settings.server')}
          subtitle={isCustom ? 'CUSTOM' : undefined}
          value={displayServer}
          chevron
          onPress={() => setShowServerEditor(!showServerEditor)}
        />
        {showServerEditor && (
          <View style={styles.serverEditor}>
            <TextField
              label={t('settings.serverUrl')}
              value={serverUrl}
              onChangeText={setServerUrl}
              placeholder="https://myserver.com"
              keyboardType="url"
              autoCapitalize="none"
              autoCorrect={false}
            />
            <Button
              title={testing ? t('settings.testing') : t('settings.testConnection')}
              variant="secondary"
              icon="flash-outline"
              loading={testing}
              disabled={!serverUrl.trim()}
              onPress={handleTestConnection}
            />
            <View style={styles.serverButtons}>
              <Button title={t('common.save')} onPress={handleSaveServer} style={styles.flex} />
              {isCustom && (
                <Button title={t('common.reset')} variant="secondary" onPress={handleResetServer} style={styles.flex} />
              )}
            </View>
          </View>
        )}
      </Section>

      <Section title={t('settings.general')} separatorInset={ICON_INSET}>
        <ListRow
          leading={icon('information-circle-outline')}
          title={t('menu.about')}
          chevron
          onPress={() => router.push('/(tabs)/menu/about')}
        />
        <ListRow
          leading={icon('document-text-outline')}
          title={t('settings.termsAndConditions')}
          chevron
          onPress={link('https://storno.ro/termeni')}
        />
        <ListRow
          leading={icon('shield-checkmark-outline')}
          title={t('settings.privacyPolicy')}
          chevron
          onPress={link('https://storno.ro/confidentialitate')}
        />
      </Section>

      <Section title={t('settings.dangerZone')} separatorInset={ICON_INSET}>
        <ListRow
          leading={<Icon name="trash-outline" size={20} color={colors.onErrorTint} />}
          title={t('settings.deleteAccount')}
          subtitle={t('settings.deleteAccountDesc')}
          destructive
          chevron
          onPress={handleDeleteAccount}
        />
      </Section>

      <ThemedText variant="footnote" style={styles.versionText}>
        Storno.ro v{Constants.expoConfig?.version ?? '1.0.0'}
      </ThemedText>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: spacing.md, paddingTop: spacing.xs, paddingBottom: 112 },
  serverEditor: { padding: spacing.md, gap: spacing.smd },
  serverButtons: { flexDirection: 'row', gap: spacing.sm },
  flex: { flex: 1 },
  versionText: { textAlign: 'center', marginTop: spacing.lg },
});
