import React, { useCallback, useEffect, useState } from 'react';
import { View, ScrollView, StyleSheet, Platform } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { remoteSigningApi, type RemoteSigningAgent, type SignRequest } from '../../../../src/api/remoteSigning';
import { PullRefreshControl } from '../../../../src/components/ui/PullRefreshControl';
import { EmptyState } from '../../../../src/components/ui/EmptyState';
import { ErrorScreen } from '../../../../src/components/ui/ErrorScreen';
import { LoadingScreen } from '../../../../src/components/ui/LoadingScreen';
import { UpgradeModal } from '../../../../src/components/shared/UpgradeModal';
import { Icon } from '../../../../src/components/ui/Icon';
import { Button, ListRow, Section, StatusPill, ThemedText } from '../../../../src/components/ui';
import { toneColor, toneTextColor } from '../../../../src/utils/detailStatus';
import { formatDateTime } from '../../../../src/utils/date';
import { agentStatus, agentStatusLine, agentStatusTone, fingerprint, requestStateTone, signBlocker } from '../../../../src/utils/remoteSigning';
import { spacing } from '../../../../src/theme';
import { useTheme } from '../../../../src/hooks/useTheme';

const REFRESH_MS = 10_000;

export default function RemoteSigningScreen() {
  const { colors, commonStyles } = useTheme();
  const { t } = useTranslation();
  const router = useRouter();
  const [focused, setFocused] = useState(false);
  const [showUpgrade, setShowUpgrade] = useState(false);

  // An agent drops to offline about 20 s after its computer goes quiet, so a 10 s refresh keeps
  // the status honest. It only runs while the screen is in front, to spare the battery.
  useFocusEffect(
    useCallback(() => {
      setFocused(true);
      return () => setFocused(false);
    }, []),
  );

  const agentsQuery = useQuery({
    queryKey: ['remoteSigningAgents'],
    queryFn: () => remoteSigningApi.agents().then((r) => r.data),
    refetchInterval: focused ? REFRESH_MS : false,
  });
  const available = agentsQuery.data?.available === true;

  const requestsQuery = useQuery({
    queryKey: ['remoteSigningRequests'],
    queryFn: () => remoteSigningApi.requests().then((r) => r.data.data ?? []),
    enabled: available,
    refetchInterval: focused && available ? REFRESH_MS : false,
  });

  const onRefresh = useCallback(
    () => Promise.all([agentsQuery.refetch(), available ? requestsQuery.refetch() : null]),
    [agentsQuery, requestsQuery, available],
  );

  if (agentsQuery.isLoading) return <LoadingScreen />;
  if (agentsQuery.isError || !agentsQuery.data) {
    return <ErrorScreen onRetry={() => agentsQuery.refetch()} />;
  }

  const refresh = <PullRefreshControl refreshing={agentsQuery.isRefetching} onRefresh={onRefresh} />;

  if (!available) {
    return (
      <ScrollView style={commonStyles.screen} refreshControl={refresh}>
        <EmptyState
          icon="lock-closed-outline"
          title={t('remoteSigning.notAvailableTitle')}
          description={t('remoteSigning.notAvailableDesc')}
          // Upgrade prompts stay off iOS (App Store guideline 3.1.1), like UpgradeModal does.
          actionLabel={Platform.OS === 'ios' ? undefined : t('upgrade.seePlans')}
          onAction={Platform.OS === 'ios' ? undefined : () => setShowUpgrade(true)}
        />
        <UpgradeModal visible={showUpgrade} onClose={() => setShowUpgrade(false)} />
      </ScrollView>
    );
  }

  const agents = agentsQuery.data.data ?? [];
  const blocker = signBlocker(agents);
  const requests = requestsQuery.data ?? [];

  return (
    <ScrollView style={commonStyles.screen} contentContainerStyle={styles.content} refreshControl={refresh}>
      <ThemedText variant="secondary" style={styles.intro}>{t('remoteSigning.intro')}</ThemedText>

      {agents.length === 0 ? (
        <NoAgentSteps />
      ) : (
        <Section title={t('remoteSigning.computers')} separatorInset={56}>
          {agents.map((agent) => <AgentRow key={agent.id} agent={agent} />)}
        </Section>
      )}

      <View style={styles.action}>
        <Button
          title={t('remoteSigning.signButton')}
          icon="create-outline"
          fullWidth
          disabled={blocker !== null}
          onPress={() => router.push('/(tabs)/menu/remote-signing/new')}
        />
        {blocker ? (
          <View style={styles.blocker}>
            <Icon name="information-circle-outline" size={16} color={colors.textTertiary} />
            <ThemedText variant="footnote" color="secondary" style={styles.flex}>
              {t(`remoteSigning.disabled.${blocker}`)}
            </ThemedText>
          </View>
        ) : null}
      </View>

      {agents.length > 0 ? (
        <Section title={t('remoteSigning.recent')}>
          {requests.length === 0 ? (
            <ThemedText variant="secondary" style={styles.noRequests}>{t('remoteSigning.noRequests')}</ThemedText>
          ) : requests.map((request) => (
            <RequestRow
              key={request.id}
              request={request}
              onPress={() => router.push(`/(tabs)/menu/remote-signing/${request.id}`)}
            />
          ))}
        </Section>
      ) : null}
    </ScrollView>
  );
}

function NoAgentSteps() {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const steps = [t('remoteSigning.noAgentStep1'), t('remoteSigning.noAgentStep2'), t('remoteSigning.noAgentStep3')];
  return (
    <View>
      <View style={styles.noAgentHead}>
        <Icon name="desktop-outline" size={40} color={colors.textTertiary} />
        <ThemedText variant="sectionTitle" color="secondary" style={styles.center}>{t('remoteSigning.noAgentTitle')}</ThemedText>
        <ThemedText variant="secondary" style={styles.center}>{t('remoteSigning.noAgentDesc')}</ThemedText>
      </View>
      <Section>
        {steps.map((step, index) => (
          <View key={index} style={styles.step}>
            <View style={[styles.stepNumber, { backgroundColor: colors.primaryTint }]}>
              <ThemedText variant="footnote" style={{ color: colors.onPrimaryTint, fontWeight: '700' }}>{index + 1}</ThemedText>
            </View>
            <ThemedText variant="body" style={styles.flex}>{step}</ThemedText>
          </View>
        ))}
      </Section>
    </View>
  );
}

function AgentRow({ agent }: { agent: RemoteSigningAgent }) {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const status = agentStatus(agent);
  const tone = agentStatusTone(status);
  const line = agentStatusLine(agent, t);
  // The same code the computer shows on its settings page, for a check at any time.
  const [code, setCode] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    fingerprint(agent.publicKey).then((c) => { if (alive) setCode(c); }).catch(() => {});
    return () => { alive = false; };
  }, [agent.publicKey]);

  return (
    <ListRow
      title={agent.name}
      subtitleLines={4}
      subtitle={
        <View style={styles.agentLines}>
          <ThemedText variant="footnote" color={toneTextColor(tone)}>{line}</ThemedText>
          {status === 'locked' ? (
            <ThemedText variant="footnote" color="secondary">{t('remoteSigning.status.lockedHelp')}</ThemedText>
          ) : null}
          {code ? (
            <ThemedText variant="footnote" color="tertiary" style={styles.mono} selectable>
              {t('remoteSigning.status.code', { code })}
            </ThemedText>
          ) : null}
        </View>
      }
      leading={
        <View style={[styles.tile, { backgroundColor: toneColor(colors, tone) + '1F' }]}>
          <Icon name={agent.platform === 'darwin' ? 'laptop-outline' : 'desktop-outline'} size={18} color={toneColor(colors, tone)} />
        </View>
      }
    />
  );
}

function RequestRow({ request, onPress }: { request: SignRequest; onPress: () => void }) {
  const { t } = useTranslation();
  const names = request.documents.map((d) => d.name).join(', ');
  return (
    <ListRow
      title={names || t('remoteSigning.documentsCount', { count: request.documents.length })}
      subtitle={formatDateTime(request.createdAt)}
      trailing={<StatusPill tone={requestStateTone(request.state)} label={t(`remoteSigning.states.${request.state}`)} />}
      chevron
      onPress={onPress}
    />
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.md, paddingBottom: spacing.xl },
  intro: { marginHorizontal: spacing.xs },
  action: { marginTop: spacing.lg, gap: spacing.sm },
  blocker: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.xs, paddingHorizontal: spacing.xs },
  flex: { flex: 1 },
  noRequests: { padding: spacing.md },
  noAgentHead: { alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.lg, paddingHorizontal: spacing.md },
  center: { textAlign: 'center' },
  step: { flexDirection: 'row', alignItems: 'center', gap: spacing.smd, padding: spacing.md },
  stepNumber: { width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  agentLines: { gap: 2 },
  mono: { fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace' },
  tile: { width: 30, height: 30, borderRadius: 8, justifyContent: 'center', alignItems: 'center' },
});
