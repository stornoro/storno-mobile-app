import React, { useCallback, useEffect, useState } from 'react';
import { AppState, StyleSheet, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { isAxiosError } from 'axios';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system/legacy';
import * as LocalAuthentication from 'expo-local-authentication';
import {
  remoteSigningApi,
  type RemoteSigningAgent,
  type RemoteSigningCertificate,
} from '../../../../src/api/remoteSigning';
import { EmptyState } from '../../../../src/components/ui/EmptyState';
import { ErrorScreen } from '../../../../src/components/ui/ErrorScreen';
import { LoadingScreen } from '../../../../src/components/ui/LoadingScreen';
import { Icon } from '../../../../src/components/ui/Icon';
import {
  BottomActionBar,
  Button,
  IconButton,
  KeyValueRow,
  ListRow,
  Section,
  Switch,
  TextField,
  ThemedText,
} from '../../../../src/components/ui';
import { showToast } from '../../../../src/utils/feedback';
import { formatDate } from '../../../../src/utils/date';
import {
  agentStatusLine,
  canSignWith,
  certificateCommonName,
  formatFileSize,
  newRequestId,
  sealPin,
  sha256OfFile,
  signBlocker,
  usableCertificates,
} from '../../../../src/utils/remoteSigning';
import { spacing, borderRadius } from '../../../../src/theme';
import { useTheme } from '../../../../src/hooks/useTheme';

type Step = 'files' | 'review' | 'pin';

interface PickedFile {
  uri: string;
  name: string;
  size: number;
}

const DEFAULT_MAX_FILE_BYTES = 15 * 1024 * 1024;
const DEFAULT_MAX_DOCUMENTS = 10;
const DEFAULT_TTL_SECONDS = 180;
// These codes mean the computer changed under us: back to the review with a fresh list.
const AGENT_CODES = ['AGENT_LOCKED', 'AGENT_OFFLINE', 'CERTIFICATE_UNAVAILABLE'];

function expiryLabel(cert: RemoteSigningCertificate): string | null {
  if (!cert.notAfter) return null;
  return Number.isNaN(Date.parse(cert.notAfter)) ? cert.notAfter : formatDate(cert.notAfter);
}

export default function NewRemoteSignScreen() {
  const { colors, commonStyles } = useTheme();
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const queryClient = useQueryClient();

  const [step, setStep] = useState<Step>('files');
  const [files, setFiles] = useState<PickedFile[]>([]);
  const [agentId, setAgentId] = useState<string | null>(null);
  const [certificateId, setCertificateId] = useState<string | null>(null);
  const [visible, setVisible] = useState(true);
  // The PIN lives only in this state and in the local of submit(). Never log it, never put it
  // in a toast, a breadcrumb or an error report. Sentry here records request URLs and status
  // codes, not bodies, and touch breadcrumbs carry no input text.
  const [pin, setPin] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [focused, setFocused] = useState(false);

  // Leaving the screen drops a typed PIN and asks for the device check again on return.
  useFocusEffect(
    useCallback(() => {
      setFocused(true);
      return () => {
        setFocused(false);
        setPin('');
        setStep((s) => (s === 'pin' ? 'review' : s));
      };
    }, []),
  );

  // Same for a trip to the background: the phone may be left unlocked on a desk.
  // 'inactive' is not enough, the Face ID sheet itself causes it.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (next) => {
      if (next === 'background') {
        setPin('');
        setStep((s) => (s === 'pin' ? 'review' : s));
      }
    });
    return () => sub.remove();
  }, []);

  const agentsQuery = useQuery({
    queryKey: ['remoteSigningAgents'],
    queryFn: () => remoteSigningApi.agents().then((r) => r.data),
    refetchInterval: focused ? 10_000 : false,
  });

  const maxFileBytes = agentsQuery.data?.maxFileBytes ?? DEFAULT_MAX_FILE_BYTES;
  const maxDocuments = agentsQuery.data?.maxDocuments ?? DEFAULT_MAX_DOCUMENTS;
  const ttlSeconds = agentsQuery.data?.ttlSeconds ?? DEFAULT_TTL_SECONDS;
  const maxMb = Math.round(maxFileBytes / (1024 * 1024));

  const agents = agentsQuery.data?.data ?? [];
  const readyAgents = agents.filter(canSignWith);
  const selectedAgent: RemoteSigningAgent | null = agentId
    ? agents.find((a) => a.id === agentId) ?? null
    : readyAgents[0] ?? null;
  const agentReady = !!selectedAgent && canSignWith(selectedAgent);
  const certificates = selectedAgent ? usableCertificates(selectedAgent) : [];
  const selectedCert = certificateId
    ? certificates.find((c) => c.id === certificateId) ?? null
    : certificates[0] ?? null;
  const showAgentChoice = readyAgents.length > 1 || (!agentReady && readyAgents.length > 0);

  async function pickFiles() {
    let result: DocumentPicker.DocumentPickerResult;
    try {
      result = await DocumentPicker.getDocumentAsync({
        type: 'application/pdf',
        multiple: true,
        copyToCacheDirectory: true,
      });
    } catch {
      showToast.error(t('remoteSigning.files.pickFailed'));
      return;
    }
    if (result.canceled || !result.assets?.length) return;

    const next = [...files];
    const problems: string[] = [];
    for (const asset of result.assets) {
      if (next.some((f) => f.uri === asset.uri)) continue;
      const looksPdf = asset.mimeType === 'application/pdf' || /\.pdf$/i.test(asset.name ?? '');
      if (!looksPdf) {
        problems.push(t('remoteSigning.files.notPdf', { name: asset.name }));
        continue;
      }
      let size = asset.size ?? 0;
      if (!size) {
        const info = await FileSystem.getInfoAsync(asset.uri);
        size = info.exists ? info.size : 0;
      }
      if (size > maxFileBytes) {
        problems.push(t('remoteSigning.files.tooLarge', { name: asset.name, size: maxMb }));
        continue;
      }
      if (next.length >= maxDocuments) {
        problems.push(t('remoteSigning.files.tooMany', { max: maxDocuments }));
        break;
      }
      next.push({ uri: asset.uri, name: asset.name || 'document.pdf', size });
    }
    setFiles(next);
    if (problems.length) showToast.error(problems[0], problems.slice(1).join('\n') || undefined);
  }

  function removeFile(uri: string) {
    setFiles((prev) => prev.filter((f) => f.uri !== uri));
  }

  function chooseAgent(id: string) {
    setAgentId(id);
    setCertificateId(null);
  }

  async function confirmOnDevice(): Promise<boolean> {
    const level = await LocalAuthentication.getEnrolledLevelAsync();
    // No passcode and no biometrics on the phone: nothing to ask, the token PIN still guards.
    if (level === LocalAuthentication.SecurityLevel.NONE) return true;
    const result = await LocalAuthentication.authenticateAsync({
      promptMessage: t('remoteSigning.review.deviceAuthPrompt'),
      cancelLabel: t('common.cancel'),
      disableDeviceFallback: false,
    });
    if (result.success) return true;
    if (result.error === 'not_enrolled' || result.error === 'not_available' || result.error === 'passcode_not_set') return true;
    if (result.error !== 'user_cancel' && result.error !== 'system_cancel' && result.error !== 'app_cancel') {
      showToast.error(t('remoteSigning.review.deviceAuthFailed'));
    }
    return false;
  }

  async function goToPin() {
    if (!agentReady || !selectedCert) return;
    let ok = false;
    try {
      ok = await confirmOnDevice();
    } catch {
      showToast.error(t('remoteSigning.review.deviceAuthFailed'));
    }
    if (!ok) return;
    setError(null);
    setPin('');
    setStep('pin');
  }

  function backFromPin() {
    setPin('');
    setError(null);
    setStep('review');
  }

  function createErrorMessage(err: unknown): { message: string; code?: string; status?: number } {
    if (!isAxiosError(err)) return { message: t('remoteSigning.errors.generic') };
    if (!err.response) return { message: t('remoteSigning.errors.network') };
    const status = err.response.status;
    const data = (err.response.data ?? {}) as { error?: string; code?: string };
    if (status === 402) return { message: t('remoteSigning.errors.plan'), code: data.code, status };
    if (status === 404) return { message: t('remoteSigning.errors.agentNotFound'), status };
    if (data.code && i18n.exists(`remoteSigning.errors.${data.code}`)) {
      return { message: t(`remoteSigning.errors.${data.code}`), code: data.code, status };
    }
    // The backend writes the 409 texts in Romanian for people, so they are fine as a fallback.
    return { message: data.error || t('remoteSigning.errors.generic'), code: data.code, status };
  }

  async function submit() {
    const typed = pin;
    // Gone from state before anything can fail, whatever the outcome.
    setPin('');
    if (!typed || !selectedAgent || !selectedCert || submitting) return;
    setSubmitting(true);
    setError(null);

    try {
      const requestId = newRequestId();

      const hashes: string[] = [];
      for (const file of files) {
        try {
          hashes.push(await sha256OfFile(file.uri));
        } catch {
          const message = t('remoteSigning.files.readFailed', { name: file.name });
          setError(message);
          showToast.error(message);
          return;
        }
      }

      let sealed: string;
      try {
        sealed = sealPin(
          { v: 1, requestId, pin: typed, hashes, exp: Math.floor(Date.now() / 1000) + ttlSeconds },
          selectedAgent.publicKey,
        );
      } catch {
        const message = t('remoteSigning.errors.sealFailed');
        setError(message);
        showToast.error(message);
        return;
      }

      try {
        const response = await remoteSigningApi.create({
          id: requestId,
          agentId: selectedAgent.id,
          certificateId: selectedCert.id,
          sealed,
          visible,
          files: files.map((f) => ({ uri: f.uri, name: f.name })),
        });
        queryClient.setQueryData(['remoteSigningRequest', response.data.id], response.data);
        queryClient.invalidateQueries({ queryKey: ['remoteSigningRequests'] });
        router.replace(`/(tabs)/menu/remote-signing/${response.data.id}`);
      } catch (err) {
        const { message, code, status } = createErrorMessage(err);
        setError(message);
        showToast.error(t('remoteSigning.errors.generic'), message);
        if (status === 402 || status === 404 || (code && AGENT_CODES.includes(code))) {
          queryClient.invalidateQueries({ queryKey: ['remoteSigningAgents'] });
          if (status !== 402) setStep('review');
        }
      }
    } finally {
      setSubmitting(false);
    }
  }

  if (agentsQuery.isLoading) return <LoadingScreen />;
  if (agentsQuery.isError || !agentsQuery.data) return <ErrorScreen onRetry={() => agentsQuery.refetch()} />;
  if (!agentsQuery.data.available) {
    return (
      <View style={commonStyles.screen}>
        <EmptyState icon="lock-closed-outline" title={t('remoteSigning.notAvailableTitle')} description={t('remoteSigning.notAvailableDesc')} />
      </View>
    );
  }

  const blocker = signBlocker(agents);

  return (
    <View style={commonStyles.screen}>
      <KeyboardAwareScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" bottomOffset={20}>
        {step === 'files' ? (
          <>
            <Section title={t('remoteSigning.files.title')}>
              {files.length === 0 ? (
                <ThemedText variant="secondary" style={styles.padded}>
                  {t('remoteSigning.files.empty', { max: maxDocuments, size: maxMb })}
                </ThemedText>
              ) : files.map((file) => (
                <ListRow
                  key={file.uri}
                  title={file.name}
                  subtitle={formatFileSize(file.size)}
                  leading={<Icon name="document-outline" size={20} color={colors.textSecondary} />}
                  trailing={
                    <IconButton
                      icon="close-circle"
                      size={36}
                      color={colors.textTertiary}
                      accessibilityLabel={t('remoteSigning.files.remove', { name: file.name })}
                      onPress={() => removeFile(file.uri)}
                    />
                  }
                />
              ))}
            </Section>
            <Button
              title={files.length ? t('remoteSigning.files.pickMore') : t('remoteSigning.files.pick')}
              icon="add-outline"
              variant="secondary"
              disabled={files.length >= maxDocuments}
              onPress={pickFiles}
              style={styles.gapTop}
            />
            {blocker ? <Notice text={t(`remoteSigning.disabled.${blocker}`)} /> : null}
          </>
        ) : null}

        {step === 'review' ? (
          <>
            <Section title={t('remoteSigning.files.title')}>
              {files.map((file) => (
                <ListRow key={file.uri} title={file.name} subtitle={formatFileSize(file.size)} />
              ))}
            </Section>

            <Section title={t('remoteSigning.review.computer')}>
              {showAgentChoice ? readyAgents.map((agent) => (
                <ListRow
                  key={agent.id}
                  title={agent.name}
                  onPress={() => chooseAgent(agent.id)}
                  trailing={<Check on={selectedAgent?.id === agent.id} />}
                />
              )) : selectedAgent ? (
                <ListRow title={selectedAgent.name} subtitle={agentStatusLine(selectedAgent, t)} />
              ) : null}
            </Section>

            {certificates.length > 0 ? (
              <Section title={t('remoteSigning.review.certificate')}>
                {certificates.map((cert) => {
                  const expiry = expiryLabel(cert);
                  return (
                    <ListRow
                      key={cert.id}
                      title={certificateCommonName(cert.subject)}
                      subtitle={expiry ? t('remoteSigning.review.expires', { date: expiry }) : undefined}
                      onPress={certificates.length > 1 ? () => setCertificateId(cert.id) : undefined}
                      trailing={certificates.length > 1 ? <Check on={selectedCert?.id === cert.id} /> : undefined}
                    />
                  );
                })}
              </Section>
            ) : null}

            <Section footer={visible ? t('remoteSigning.review.visibleOn') : t('remoteSigning.review.visibleOff')}>
              <ListRow
                title={t('remoteSigning.review.visible')}
                trailing={<Switch value={visible} onValueChange={setVisible} accessibilityLabel={t('remoteSigning.review.visible')} />}
              />
            </Section>

            {!agentReady ? <Notice text={t('remoteSigning.review.agentNotReady')} /> : null}
          </>
        ) : null}

        {step === 'pin' && selectedAgent ? (
          <>
            <Section>
              <KeyValueRow label={t('remoteSigning.review.computer')} value={selectedAgent.name} />
              <KeyValueRow label={t('remoteSigning.files.title')} value={t('remoteSigning.documentsCount', { count: files.length })} />
              {selectedCert ? <KeyValueRow label={t('remoteSigning.review.certificate')} value={certificateCommonName(selectedCert.subject)} /> : null}
            </Section>
            <TextField
              label={t('remoteSigning.pin.label')}
              value={pin}
              onChangeText={setPin}
              secureTextEntry
              autoComplete="off"
              textContentType="none"
              importantForAutofill="no"
              autoCorrect={false}
              autoCapitalize="none"
              spellCheck={false}
              autoFocus
              editable={!submitting}
              returnKeyType="done"
              onSubmitEditing={submit}
              helper={t('remoteSigning.pin.hint')}
              error={error ?? undefined}
              style={styles.gapTop}
            />
          </>
        ) : null}
      </KeyboardAwareScrollView>

      <BottomActionBar followKeyboard>
        <View style={styles.bar}>
          {step !== 'files' ? (
            <Button
              title={t('common.back')}
              variant="secondary"
              disabled={submitting}
              onPress={step === 'pin' ? backFromPin : () => setStep('files')}
              style={styles.flex}
            />
          ) : null}
          {step === 'files' ? (
            <Button title={t('common.next')} fullWidth disabled={files.length === 0} onPress={() => setStep('review')} style={styles.flex} />
          ) : null}
          {step === 'review' ? (
            <Button
              title={t('remoteSigning.review.confirm')}
              icon="lock-closed-outline"
              disabled={!agentReady || !selectedCert || files.length === 0}
              onPress={goToPin}
              style={styles.flex2}
            />
          ) : null}
          {step === 'pin' ? (
            <Button
              title={submitting ? t('remoteSigning.pin.sending') : t('remoteSigning.pin.submit')}
              icon="create-outline"
              loading={submitting}
              disabled={!pin || submitting}
              onPress={submit}
              style={styles.flex2}
            />
          ) : null}
        </View>
      </BottomActionBar>
    </View>
  );
}

function Check({ on }: { on: boolean }) {
  const { colors } = useTheme();
  return <Icon name={on ? 'checkmark-circle' : 'ellipse-outline'} size={22} color={on ? colors.primary : colors.textTertiary} />;
}

function Notice({ text }: { text: string }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.notice, { backgroundColor: colors.warningTint }]}>
      <Icon name="warning-outline" size={18} color={colors.onWarningTint} />
      <ThemedText variant="bodyMedium" style={[styles.flex, { color: colors.onWarningTint }]}>{text}</ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.md, paddingBottom: spacing.xl },
  padded: { padding: spacing.md },
  gapTop: { marginTop: spacing.md },
  bar: { flexDirection: 'row', gap: spacing.sm },
  flex: { flex: 1 },
  flex2: { flex: 2 },
  notice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.md,
    marginTop: spacing.md,
    borderRadius: borderRadius.group,
  },
});
