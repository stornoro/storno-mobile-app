import React, { useState, useEffect } from 'react';
import { View, ScrollView, StyleSheet, ActivityIndicator, Share, Platform } from 'react-native';
import { Image } from 'expo-image';
import { prompt } from '../../../../src/components/ui/PromptDialog';
import { showToast } from '../../../../src/utils/feedback';
import { useTranslation } from 'react-i18next';
import { useAuthStore } from '../../../../src/stores/authStore';
import { mfaApi, type MfaStatus } from '../../../../src/api/mfa';
import { spacing, borderRadius } from '../../../../src/theme';
import { Button, ListRow, Section, StatusPill, TextField, ThemedText } from '../../../../src/components/ui';
import { Icon } from '../../../../src/components/ui/Icon';
import { useTheme } from '../../../../src/hooks/useTheme';

export default function MfaSettingsScreen() {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const fetchUser = useAuthStore((s) => s.fetchUser);

  const [status, setStatus] = useState<MfaStatus | null>(null);
  const [loading, setLoading] = useState(true);

  // Setup flow
  const [setupStep, setSetupStep] = useState<'idle' | 'qr' | 'verify' | 'backup'>('idle');
  const [qrCode, setQrCode] = useState('');
  const [secret, setSecret] = useState('');
  const [verifyCode, setVerifyCode] = useState('');
  const [backupCodes, setBackupCodes] = useState<string[]>([]);
  const [setupLoading, setSetupLoading] = useState(false);

  useEffect(() => {
    loadStatus();
  }, []);

  async function loadStatus() {
    try {
      const { data } = await mfaApi.getStatus();
      setStatus(data);
    } catch {
      showToast.error('MFA', t('mfa.statusLoadError'));
    } finally {
      setLoading(false);
    }
  }

  async function handleStartSetup() {
    setSetupLoading(true);
    try {
      const { data } = await mfaApi.setupTotp();
      setQrCode(data.qrCode);
      setSecret(data.secret);
      setSetupStep('qr');
    } catch {
      showToast.error('MFA', t('mfa.enableError'));
    } finally {
      setSetupLoading(false);
    }
  }

  async function handleVerifyAndEnable() {
    if (verifyCode.length !== 6) return;
    setSetupLoading(true);
    try {
      const { data } = await mfaApi.enableTotp(verifyCode);
      setBackupCodes(data.backupCodes);
      setSetupStep('backup');
      showToast.success('MFA', t('mfa.enableSuccess'));
      loadStatus();
      fetchUser();
    } catch {
      setVerifyCode('');
      showToast.error('MFA', t('mfa.invalidCode'));
    } finally {
      setSetupLoading(false);
    }
  }

  async function handleDisable() {
    const password = await prompt({
      title: t('mfa.disable'),
      message: t('mfa.disableConfirm'),
      placeholder: t('mfa.passwordPlaceholder'),
      secure: true,
      destructive: true,
      confirmLabel: t('mfa.disable'),
      validate: (v) => (v.trim() ? null : t('validation.required', { defaultValue: t('common.error') })),
    });
    if (password === null) return;
    try {
      await mfaApi.disableTotp(password.trim());
      showToast.success('MFA', t('mfa.disableSuccess'));
      loadStatus();
      fetchUser();
      setSetupStep('idle');
    } catch {
      showToast.error('MFA', t('mfa.disableError'));
    }
  }

  async function handleRegenerate() {
    const password = await prompt({
      title: t('mfa.regenerate'),
      message: t('mfa.regenerateConfirm'),
      placeholder: t('mfa.passwordPlaceholder'),
      secure: true,
      confirmLabel: t('mfa.regenerate'),
      validate: (v) => (v.trim() ? null : t('validation.required', { defaultValue: t('common.error') })),
    });
    if (password === null) return;
    try {
      const { data } = await mfaApi.regenerateBackupCodes(password.trim());
      setBackupCodes(data.backupCodes);
      setSetupStep('backup');
      showToast.success('MFA', t('mfa.regenerateSuccess'));
      loadStatus();
    } catch {
      showToast.error('MFA', t('mfa.regenerateError'));
    }
  }

  async function handleShareCodes() {
    const text = `Storno - Coduri de recuperare 2FA\n${'='.repeat(40)}\n\n${backupCodes.join('\n')}\n\nFiecare cod poate fi folosit o singura data.`;
    await Share.share({ message: text });
  }

  function formatSecret(s: string): string {
    return s.match(/.{1,4}/g)?.join(' ') ?? s;
  }

  if (loading) {
    return (
      <View style={[styles.centered, { backgroundColor: colors.groupedBackground }]}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  return (
    <ScrollView
      style={{ backgroundColor: colors.groupedBackground }}
      contentContainerStyle={styles.content}
      contentInsetAdjustmentBehavior="automatic"
      keyboardShouldPersistTaps="handled"
    >
      <Section footer={t('mfa.description')}>
        <ListRow
          title={t('mfa.title')}
          trailing={
            <StatusPill
              tone={status?.totpEnabled ? 'success' : 'neutral'}
              label={status?.totpEnabled ? t('mfa.enabled') : t('mfa.disabled')}
            />
          }
        />
      </Section>

      {!status?.totpEnabled && setupStep === 'idle' && (
        <View style={styles.block}>
          <Button
            title={t('mfa.enable')}
            icon="shield-checkmark-outline"
            loading={setupLoading}
            onPress={handleStartSetup}
            fullWidth
          />
        </View>
      )}

      {setupStep === 'qr' && (
        <View style={styles.block}>
          <View style={[styles.panel, { backgroundColor: colors.surface }]}>
            <ThemedText variant="bodyLarge">{t('mfa.setupStep1')}</ThemedText>
            {qrCode ? (
              <View style={styles.qrContainer}>
                <Image source={{ uri: qrCode }} style={styles.qrImage} contentFit="contain" />
              </View>
            ) : null}
            <ThemedText variant="footnote">{t('mfa.setupStep2')}</ThemedText>
            <View style={[styles.secretContainer, { backgroundColor: colors.surfaceVariant }]}>
              <ThemedText variant="bodyMedium" style={styles.mono} selectable>{formatSecret(secret)}</ThemedText>
            </View>
          </View>
          <Button title={t('common.next')} onPress={() => setSetupStep('verify')} fullWidth />
        </View>
      )}

      {setupStep === 'verify' && (
        <View style={styles.block}>
          <View style={[styles.panel, { backgroundColor: colors.surface }]}>
            <ThemedText variant="bodyLarge">{t('mfa.setupStep3')}</ThemedText>
            <TextField
              value={verifyCode}
              onChangeText={(text) => setVerifyCode(text.replace(/[^0-9]/g, ''))}
              placeholder={t('auth.mfaTotpPlaceholder')}
              keyboardType="number-pad"
              maxLength={6}
              autoFocus
              textContentType="oneTimeCode"
            />
          </View>
          <View style={styles.buttonRow}>
            <Button title={t('common.back')} variant="secondary" onPress={() => setSetupStep('qr')} style={styles.flex} />
            <Button
              title={t('mfa.verifyButton')}
              loading={setupLoading}
              disabled={verifyCode.length !== 6}
              onPress={handleVerifyAndEnable}
              style={styles.flex2}
            />
          </View>
        </View>
      )}

      {setupStep === 'backup' && (
        <View style={styles.block}>
          <View style={[styles.panel, { backgroundColor: colors.surface }]}>
            <View style={styles.backupHeader}>
              <Icon name="key-outline" size={24} color={colors.warning} />
              <ThemedText variant="sectionTitle">{t('mfa.backupCodes')}</ThemedText>
            </View>
            <ThemedText variant="secondary">{t('mfa.backupCodesDescription')}</ThemedText>
            <View style={styles.codesGrid}>
              {backupCodes.map((code, i) => (
                <View key={i} style={[styles.codeChip, { backgroundColor: colors.surfaceVariant }]}>
                  <ThemedText variant="bodyMedium" style={styles.mono} selectable>{code}</ThemedText>
                </View>
              ))}
            </View>
            <ThemedText variant="footnote" color="warning">{t('mfa.backupCodesWarning')}</ThemedText>
          </View>
          <Button title={t('mfa.share')} variant="secondary" icon="share-outline" onPress={handleShareCodes} fullWidth />
          <Button title={t('common.close')} onPress={() => setSetupStep('idle')} fullWidth />
        </View>
      )}

      {status?.totpEnabled && setupStep === 'idle' && (
        <>
          <Section>
            <ListRow
              title={t('mfa.backupCodes')}
              subtitle={t('mfa.backupCodesRemaining', { count: status.backupCodesRemaining })}
              trailing={
                <Button title={t('mfa.regenerate')} variant="secondary" size="sm" icon="refresh-outline" onPress={handleRegenerate} />
              }
            />
          </Section>
          <Section style={styles.lastSection}>
            <ListRow
              leading={<Icon name="shield-outline" size={20} color={colors.onErrorTint} />}
              title={t('mfa.disable')}
              destructive
              onPress={handleDisable}
            />
          </Section>
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: spacing.md, paddingTop: spacing.md, paddingBottom: 112 },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  block: { marginTop: spacing.md, gap: spacing.smd },
  panel: { borderRadius: borderRadius.group, padding: spacing.md, gap: spacing.smd },
  // QR scanners need a light background in dark mode too.
  qrContainer: { alignItems: 'center', backgroundColor: '#ffffff', borderRadius: borderRadius.md, padding: spacing.md, alignSelf: 'center' },
  qrImage: { width: 220, height: 220 },
  secretContainer: { borderRadius: borderRadius.md, padding: spacing.md },
  mono: { fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace', textAlign: 'center', letterSpacing: 1 },
  buttonRow: { flexDirection: 'row', gap: spacing.sm },
  flex: { flex: 1 },
  flex2: { flex: 2 },
  backupHeader: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  codesGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  codeChip: { borderRadius: borderRadius.md, paddingHorizontal: spacing.md, paddingVertical: spacing.sm, width: '48%', alignItems: 'center' },
  lastSection: { marginTop: spacing.sm },
});
