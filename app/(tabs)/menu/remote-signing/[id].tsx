import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, View } from 'react-native';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { isAxiosError } from 'axios';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import {
  isOpenState,
  remoteSigningApi,
  signedDocumentPath,
  type RemoteSigningAgentsResponse,
  type SignRequest,
  type SignRequestDocument,
} from '../../../../src/api/remoteSigning';
import { getApiBaseUrl } from '../../../../src/utils/constants';
import { useAuthStore } from '../../../../src/stores/authStore';
import { useCompanyStore } from '../../../../src/stores/companyStore';
import { EmptyState } from '../../../../src/components/ui/EmptyState';
import { LoadingScreen } from '../../../../src/components/ui/LoadingScreen';
import { Icon } from '../../../../src/components/ui/Icon';
import { Button, IconButton, KeyValueRow, ListRow, Section, StatusPill, ThemedText } from '../../../../src/components/ui';
import { showToast } from '../../../../src/utils/feedback';
import { formatDateTime } from '../../../../src/utils/date';
import { toneColor, toneTextColor } from '../../../../src/utils/detailStatus';
import { failureKey, formatFileSize, requestStateTone } from '../../../../src/utils/remoteSigning';
import { spacing, borderRadius } from '../../../../src/theme';
import { useTheme } from '../../../../src/hooks/useTheme';

const POLL_MS = 2_000;

function formatCountdown(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}

export default function RemoteSignRequestScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors, commonStyles } = useTheme();
  const { t } = useTranslation();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [focused, setFocused] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      setFocused(true);
      return () => setFocused(false);
    }, []),
  );

  // Polls only while the screen is in front and the request can still change.
  const { data: request, isLoading } = useQuery({
    queryKey: ['remoteSigningRequest', id],
    queryFn: () => remoteSigningApi.get(id!).then((r) => r.data),
    enabled: !!id,
    refetchInterval: (query) => (focused && isOpenState(query.state.data?.state) ? POLL_MS : false),
  });

  // Read from the cache the list screens filled; only for the computer's name.
  const { data: agentsData } = useQuery<RemoteSigningAgentsResponse>({
    queryKey: ['remoteSigningAgents'],
    queryFn: () => remoteSigningApi.agents().then((r) => r.data),
    staleTime: 60_000,
  });
  const agentName = agentsData?.data?.find((a) => a.id === request?.agentId)?.name;

  const state = request?.state;
  const open = isOpenState(state);

  // The countdown ticks only while someone looks at it.
  useEffect(() => {
    if (!focused || state !== 'pending') return;
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [focused, state]);

  // A final state can change the computer too (a wrong PIN locks it), so both lists refresh.
  useEffect(() => {
    if (!state || open) return;
    queryClient.invalidateQueries({ queryKey: ['remoteSigningRequests'] });
    queryClient.invalidateQueries({ queryKey: ['remoteSigningAgents'] });
  }, [state, open, queryClient]);

  const cancelMutation = useMutation({
    mutationFn: () => remoteSigningApi.cancel(id!).then((r) => r.data),
    onSuccess: (data) => {
      queryClient.setQueryData(['remoteSigningRequest', id], data);
      showToast.success(t('remoteSigning.progress.cancelled'));
    },
    onError: (err) => {
      const body = isAxiosError(err) ? (err.response?.data as { error?: string; request?: SignRequest } | undefined) : undefined;
      if (body?.request) queryClient.setQueryData(['remoteSigningRequest', id], body.request);
      showToast.error(t('common.error'), body?.error ?? t('error.generic'));
    },
  });

  async function shareDocument(doc: SignRequestDocument) {
    if (!request) return;
    setDownloadingId(doc.id);
    try {
      const { token, user } = useAuthStore.getState();
      const companyId = useCompanyStore.getState().selectedCompanyId;
      const name = doc.signedName ?? doc.name;
      const safeName = name.replace(/[^A-Za-z0-9._-]+/g, '_') || 'document-semnat.pdf';
      // One folder per document, so two files with the same name do not overwrite each other.
      const dir = `${FileSystem.cacheDirectory}remote-signing/${doc.id}/`;
      await FileSystem.makeDirectoryAsync(dir, { intermediates: true });
      const result = await FileSystem.downloadAsync(
        `${getApiBaseUrl()}${signedDocumentPath(request.id, doc.id)}`,
        `${dir}${safeName}`,
        {
          headers: {
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
            ...(user?.organization?.id ? { 'X-Organization': user.organization.id } : {}),
            ...(companyId ? { 'X-Company': companyId } : {}),
          },
        },
      );
      if (result.status !== 200) {
        showToast.error(t('remoteSigning.progress.shareFailed'));
        return;
      }
      setDownloadingId(null);
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(result.uri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf' });
      }
    } catch {
      showToast.error(t('remoteSigning.progress.shareFailed'));
    } finally {
      setDownloadingId(null);
    }
  }

  if (isLoading) return <LoadingScreen />;
  // A failed poll keeps the last answer on screen; only a request never loaded is "not found".
  if (!request) {
    return (
      <View style={commonStyles.screen}>
        <EmptyState icon="document-outline" title={t('remoteSigning.progress.notFound')} />
      </View>
    );
  }

  const tone = requestStateTone(request.state);
  const remaining = Date.parse(request.expiresAt) - now;
  const ttlMinutes = Math.max(1, Math.round((Date.parse(request.expiresAt) - Date.parse(request.createdAt)) / 60_000)) || 3;

  let title: string;
  let description: string | null = null;
  switch (request.state) {
    case 'pending':
      title = t('remoteSigning.progress.pendingTitle');
      description = remaining > 0
        ? t('remoteSigning.progress.pendingDesc', { time: formatCountdown(remaining) })
        : t('remoteSigning.progress.pendingExpiring');
      break;
    case 'claimed':
      title = t('remoteSigning.progress.claimedTitle');
      description = t('remoteSigning.progress.claimedDesc');
      break;
    case 'signed':
      title = t('remoteSigning.progress.signedTitle');
      description = t('remoteSigning.progress.signedDesc');
      break;
    case 'expired':
      title = t('remoteSigning.progress.expiredTitle');
      description = t('remoteSigning.progress.expiredDesc', { minutes: ttlMinutes });
      break;
    case 'cancelled':
      title = t('remoteSigning.progress.cancelledTitle');
      description = t('remoteSigning.progress.cancelledDesc');
      break;
    default: {
      const key = failureKey(request.failure);
      title = key === 'wrongPin'
        ? t('remoteSigning.failure.wrongPinTitle')
        : key === 'locked' ? t('remoteSigning.failure.lockedTitle') : t('remoteSigning.progress.failedTitle');
      description = t(`remoteSigning.failure.${key}`);
    }
  }

  const final = !open;
  // While the computer is locked, another try from the phone would only be refused.
  const offerNext = final && !(request.state === 'failed' && failureKey(request.failure) === 'locked');
  const canRetry = request.state !== 'signed';

  return (
    <ScrollView style={commonStyles.screen} contentContainerStyle={styles.content}>
      <View style={styles.header}>
        <StatusPill tone={tone} label={t(`remoteSigning.states.${request.state}`)} />
        <View style={styles.titleLine}>
          {open ? <ActivityIndicator color={toneColor(colors, tone)} /> : null}
          <ThemedText variant="title" style={styles.flex}>{title}</ThemedText>
        </View>
        {description ? (
          <ThemedText variant="bodyMedium" color={request.state === 'failed' ? toneTextColor(tone) : 'secondary'}>
            {description}
          </ThemedText>
        ) : null}
      </View>

      {request.state === 'failed' && request.message ? (
        <View style={[styles.banner, { backgroundColor: colors.errorTint }]}>
          <Icon name="chatbox-ellipses-outline" size={16} color={colors.onErrorTint} style={styles.bannerIcon} />
          <View style={styles.flex}>
            <ThemedText variant="footnote" style={{ color: colors.onErrorTint, fontWeight: '600' }}>
              {t('remoteSigning.progress.agentMessage')}
            </ThemedText>
            <ThemedText variant="bodyMedium" style={{ color: colors.onErrorTint }}>{request.message}</ThemedText>
          </View>
        </View>
      ) : null}

      {request.state === 'pending' ? (
        <Button
          title={t('remoteSigning.progress.cancel')}
          variant="destructiveTinted"
          icon="close-outline"
          fullWidth
          loading={cancelMutation.isPending}
          onPress={() => cancelMutation.mutate()}
          style={styles.action}
        />
      ) : null}

      <Section title={t('remoteSigning.progress.documents')}>
        {request.documents.map((doc) => {
          const shareable = request.state === 'signed' && doc.signed;
          const notSigned = final && !doc.signed && (doc.outcome === 'failed' || doc.outcome === 'skipped');
          return (
            <ListRow
              key={doc.id}
              title={shareable ? doc.signedName ?? doc.name : doc.name}
              subtitleLines={3}
              subtitle={
                notSigned
                  ? `${t('remoteSigning.progress.documentFailed')}${doc.message ? `. ${doc.message}` : ''}`
                  : formatFileSize(shareable ? doc.signedSize : doc.size) || undefined
              }
              leading={<Icon name={shareable ? 'document-lock-outline' : 'document-outline'} size={20} color={shareable ? colors.success : colors.textSecondary} />}
              trailing={shareable ? (
                downloadingId === doc.id ? <ActivityIndicator /> : (
                  <IconButton
                    icon="share-outline"
                    size={36}
                    accessibilityLabel={t('remoteSigning.progress.share', { name: doc.signedName ?? doc.name })}
                    onPress={() => shareDocument(doc)}
                  />
                )
              ) : undefined}
              onPress={shareable && downloadingId === null ? () => shareDocument(doc) : undefined}
            />
          );
        })}
      </Section>

      <Section>
        {agentName ? <KeyValueRow label={t('remoteSigning.progress.computer')} value={agentName} /> : null}
        <KeyValueRow label={t('common.date')} value={formatDateTime(request.createdAt)} />
      </Section>

      {offerNext ? (
        <Button
          title={canRetry ? t('remoteSigning.progress.retry') : t('remoteSigning.progress.signAnother')}
          variant="secondary"
          icon="create-outline"
          fullWidth
          onPress={() => router.replace('/(tabs)/menu/remote-signing/new')}
          style={styles.action}
        />
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.md, paddingBottom: spacing.xl },
  header: { gap: spacing.sm, marginBottom: spacing.md, alignItems: 'flex-start' },
  titleLine: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, alignSelf: 'stretch' },
  flex: { flex: 1 },
  banner: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm, borderRadius: borderRadius.group, padding: spacing.smd, marginBottom: spacing.md },
  bannerIcon: { marginTop: 2 },
  action: { marginBottom: spacing.md },
});
