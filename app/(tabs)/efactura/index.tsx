import React, {memo, useCallback, useEffect, useRef, useState, useMemo } from 'react';
import {
  View,
  Pressable,
  ScrollView,
  StyleSheet,
  Animated,
} from 'react-native';
import { PullRefreshControl } from '../../../src/components/ui/PullRefreshControl';
import { useQuery, useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { telemetry } from '../../../src/utils/telemetry';
import { EFACTURA_EVENTS } from '../../../src/constants/telemetryEvents';
import { syncApi } from '../../../src/api/sync';
import { anafApi } from '../../../src/api/anaf';
import { invoiceApi } from '../../../src/api/invoices';
import { companyApi } from '../../../src/api/companies';
import { useCompanyStore } from '../../../src/stores/companyStore';
import { useModules, MODULE_KEYS } from '../../../src/hooks/useModules';
import { useSyncProgress } from '../../../src/hooks/useSyncProgress';
import { EmptyState } from '../../../src/components/ui/EmptyState';
import { SkeletonCard, SkeletonListItem } from '../../../src/components/ui/Skeleton';
import { timeAgo } from '../../../src/utils/date';
import { formatMoney } from '../../../src/utils/money';
import { invoiceStatusTone } from '../../../src/utils/documentTone';
import { spacing, type ThemeColors } from '../../../src/theme';
import { Button, IconButton, ListRow, ScreenHeader, Section, ThemedText, type TextColor } from '../../../src/components/ui';
import { DocSubtitle } from '../../../src/components/ui/DocSubtitle';
import { textColor } from '../../../src/components/ui/ThemedText';
import { useTheme } from '../../../src/hooks/useTheme';
import { showToast, confirm } from '../../../src/utils/feedback';
import type { SyncResult, SyncLogEntry } from '../../../src/types';

// ─── Main Screen ────────────────────────────────────────────────────────────

export default function EFacturaScreen() {
  const { colors, commonStyles } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { t } = useTranslation();
  const router = useRouter();
  const queryClient = useQueryClient();
  const companies = useCompanyStore((s) => s.companies);
  const companyLoading = useCompanyStore((s) => s.isLoading);
  const selectedCompanyId = useCompanyStore((s) => s.selectedCompanyId);
  const { isModuleEnabled } = useModules();

  const { syncing, progress, result: realtimeResult, error: syncError, clearError } = useSyncProgress();
  const [syncResult, setSyncResult] = useState<SyncResult['stats'] | null>(null);

  const displayResult = realtimeResult || syncResult;

  const { data: syncStatus, isLoading, isRefetching, refetch } = useQuery({
    queryKey: ['syncStatus', selectedCompanyId],
    queryFn: () => syncApi.status().then((r) => r.data),
    enabled: !!selectedCompanyId,
  });

  const { data: anafStatus } = useQuery({
    queryKey: ['anafStatus', selectedCompanyId],
    queryFn: () => anafApi.status().then((r) => r.data),
    enabled: !!selectedCompanyId,
  });

  const {
    data: syncLogData,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = useInfiniteQuery({
    queryKey: ['syncLog', selectedCompanyId],
    queryFn: ({ pageParam = 0 }) =>
      syncApi.log({ limit: 10, offset: pageParam }).then((r) => r.data),
    initialPageParam: 0,
    getNextPageParam: (lastPage, allPages) => {
      const loaded = allPages.reduce((sum, p) => sum + p.entries.length, 0);
      return loaded < lastPage.total ? loaded : undefined;
    },
    enabled: !!selectedCompanyId,
  });

  const syncLog = syncLogData?.pages.flatMap((p) => p.entries) ?? [];

  const { data: rejectedData } = useQuery({
    queryKey: ['rejectedInvoices', selectedCompanyId],
    queryFn: () => invoiceApi.list({ status: 'rejected', limit: 5 }).then((r) => r.data),
    enabled: !!selectedCompanyId,
  });

  const rejectedCount = rejectedData?.total ?? 0;

  const syncMutation = useMutation({
    mutationFn: () => syncApi.trigger(),
    onSuccess: (response) => {
      telemetry.track(EFACTURA_EVENTS.SYNC_TRIGGERED);
      const result = response.data as SyncResult | undefined;
      if (result?.stats) {
        setSyncResult(result.stats);
      }
    },
    onError: (err: any) => {
      setSyncResult(null);
      const data = err?.response?.data;
      if (err?.response?.status === 429 && data?.error) {
        showToast.error(t('efactura.syncError'), data.error);
      }
    },
  });

  const isSyncing = syncing || syncMutation.isPending;

  const activateSyncMutation = useMutation({
    mutationFn: () => {
      if (!selectedCompanyId) throw new Error('No company selected');
      return companyApi.toggleSync(selectedCompanyId);
    },
    onSuccess: () => {
      showToast.success(t('efactura.activateSyncSuccess'));
      queryClient.invalidateQueries({ queryKey: ['syncStatus', selectedCompanyId] });
      queryClient.invalidateQueries({ queryKey: ['companies'] });
    },
    onError: async (err: any) => {
      const messageKey = err?.response?.data?.messageKey;
      if (messageKey === 'error.sync.enable_no_token') {
        const ok = await confirm({
          title: t('efactura.activateSyncError'),
          message: t('efactura.activateSyncNoToken'),
          confirmLabel: t('efactura.connectAnaf'),
          cancelLabel: t('common.cancel'),
        });
        if (ok) router.push('/(tabs)/efactura/anaf-token');
        return;
      }
      showToast.error(t('efactura.activateSyncError'));
    },
  });

  const tokenDaysLeft = anafStatus?.nearestExpiry
    ? Math.ceil((new Date(anafStatus.nearestExpiry).getTime() - Date.now()) / 86400000)
    : null;
  const tokenExpiringSoon = tokenDaysLeft !== null && tokenDaysLeft > 0 && tokenDaysLeft <= 7;

  const handleRefresh = () => {
    refetch();
    queryClient.invalidateQueries({ queryKey: ['syncLog', selectedCompanyId] });
    queryClient.invalidateQueries({ queryKey: ['rejectedInvoices', selectedCompanyId] });
    queryClient.invalidateQueries({ queryKey: ['anafStatus', selectedCompanyId] });
  };

  // Health logic
  const healthTone: 'success' | 'warning' | 'error' =
    syncStatus?.syncEnabled && syncStatus?.hasValidToken && !tokenExpiringSoon
      ? 'success'
      : syncStatus?.syncEnabled && (tokenExpiringSoon || anafStatus?.hasExpiredTokens)
        ? 'warning'
        : 'error';
  const healthColor = colors[healthTone];

  const healthLabel =
    healthTone === 'success'
      ? t('efactura.systemActive')
      : healthTone === 'warning'
        ? t('efactura.systemWarning')
        : t('efactura.systemError');

  // No companies
  if (!companyLoading && companies.length === 0) {
    return (
      <View style={commonStyles.screen}>
        <ScreenHeader title={t('efactura.title')} />
        <NoCompanyState onAdd={() => router.push('/(tabs)/menu/companies')} />
      </View>
    );
  }

  // Loading
  if (isLoading) {
    return (
      <View style={commonStyles.screen}>
        <ScreenHeader title={t('efactura.title')} />
        <View style={styles.content}>
          <SkeletonCard lines={3} />
          <SkeletonCard lines={2} />
          <SkeletonListItem />
          <SkeletonListItem />
          <SkeletonListItem />
        </View>
      </View>
    );
  }

  return (
    <View style={commonStyles.screen}>
      <ScreenHeader title={t('efactura.title')} subtitle={healthLabel} />

      <ScrollView
        refreshControl={<PullRefreshControl refreshing={isRefetching} onRefresh={handleRefresh} />}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {/* ── Section 1: StatusHeroCard ─────────────────────────────────── */}
        <StatusHeroCard
          healthColor={healthColor}
          healthLabel={healthLabel}
          syncEnabled={!!syncStatus?.syncEnabled}
          hasValidToken={!!syncStatus?.hasValidToken}
          tokenExpiringSoon={tokenExpiringSoon}
          lastSyncedAt={syncStatus?.lastSyncedAt ?? null}
          onTokenPress={() => router.push('/(tabs)/efactura/anaf-token')}
        />

        {/* ── Section 2: SyncActionSection ─────────────────────────────── */}
        <SyncActionSection
          isSyncing={isSyncing}
          progress={progress}
          displayResult={displayResult}
          syncDisabled={!!syncStatus && !syncStatus.syncEnabled}
          activatingSync={activateSyncMutation.isPending}
          onSync={() => syncMutation.mutate()}
          onActivateSync={() => activateSyncMutation.mutate()}
          onDismissResult={() => setSyncResult(null)}
        />

        {/* ── Section 3: AlertsSection ─────────────────────────────────── */}
        <AlertsSection
          tokenExpiringSoon={tokenExpiringSoon}
          tokenDaysLeft={tokenDaysLeft}
          rejectedCount={rejectedCount}
          syncError={syncError}
          hasExpiredTokens={!!anafStatus?.hasExpiredTokens}
          onTokenPress={() => router.push('/(tabs)/efactura/anaf-token')}
          onRejectedPress={() => router.push({ pathname: '/(tabs)/invoices', params: { status: 'rejected' } })}
          onDismissError={clearError}
        />

        {/* ── Section 4: SyncActivityFeed ──────────────────────────────── */}
        <SyncActivityFeed
          entries={syncLog}
          hasMore={!!hasNextPage}
          loadingMore={isFetchingNextPage}
          onLoadMore={() => fetchNextPage()}
          onViewAll={() => router.push('/(tabs)/invoices')}
          onItemPress={(id) => router.push(`/(tabs)/invoices/${id}`)}
        />

        {/* ── Section 5: QuickNavigation ───────────────────────────────── */}
        <Section style={styles.block}>
          {isModuleEnabled(MODULE_KEYS.SPV_MESSAGES) && (
            <ListRow
              leading={<Ionicons name="mail-outline" size={22} color={colors.primaryText} />}
              title={t('efactura.messages')}
              chevron
              onPress={() => router.push('/(tabs)/efactura/messages')}
            />
          )}
          <ListRow
            leading={<Ionicons name="key-outline" size={22} color={colors.primaryText} />}
            title={t('efactura.manageTokens')}
            chevron
            onPress={() => router.push('/(tabs)/efactura/anaf-token')}
          />
        </Section>
      </ScrollView>
    </View>
  );
}

// ─── Section 1: StatusHeroCard ──────────────────────────────────────────────

function StatusHeroCard({
  healthColor,
  healthLabel,
  syncEnabled,
  hasValidToken,
  tokenExpiringSoon,
  lastSyncedAt,
  onTokenPress,
}: {
  healthColor: string;
  healthLabel: string;
  syncEnabled: boolean;
  hasValidToken: boolean;
  tokenExpiringSoon: boolean;
  lastSyncedAt: string | null;
  onTokenPress?: () => void;
}) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { t } = useTranslation();
  const pulseAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    const animation = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, { toValue: 1, duration: 1000, useNativeDriver: true }),
        Animated.timing(pulseAnim, { toValue: 0.4, duration: 1000, useNativeDriver: true }),
      ]),
    );
    animation.start();
    return () => animation.stop();
  }, [pulseAnim]);

  const syncLabel = syncEnabled ? t('efactura.syncActive') : t('efactura.syncInactive');
  const tokenLabel = hasValidToken
    ? t('efactura.tokenValid')
    : t('efactura.tokenMissing');
  const lastSyncLabel = lastSyncedAt ? timeAgo(lastSyncedAt) : t('efactura.never');

  return (
    <Section style={styles.block}>
      <View style={styles.heroHeader}>
        <Animated.View
          style={[styles.pulseDot, { backgroundColor: healthColor, opacity: pulseAnim }]}
        />
        <ThemedText variant="rowTitle" style={styles.flex}>{healthLabel}</ThemedText>
        {lastSyncedAt && <ThemedText variant="footnote">{timeAgo(lastSyncedAt)}</ThemedText>}
      </View>
      <StatRow
        icon="sync-outline"
        label={t('efactura.syncStatus')}
        value={syncLabel}
        tone={syncEnabled ? 'success' : 'tertiary'}
      />
      <StatRow
        icon="key-outline"
        label={t('efactura.tokenStatus')}
        value={tokenLabel}
        tone={hasValidToken ? 'success' : 'error'}
        onPress={!hasValidToken ? onTokenPress : undefined}
      />
      <StatRow
        icon="time-outline"
        label={t('efactura.lastSyncLabel')}
        value={lastSyncLabel}
        tone="primary"
      />
    </Section>
  );
}

function StatRow({ icon, label, value, tone, onPress }: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  value: string;
  tone: TextColor;
  onPress?: () => void;
}) {
  const { colors } = useTheme();
  return (
    <ListRow
      leading={<Ionicons name={icon} size={20} color={textColor(colors, tone)} />}
      title={label}
      trailing={<ThemedText variant="rowTitle" color={tone} numberOfLines={1}>{value}</ThemedText>}
      chevron={!!onPress}
      onPress={onPress}
    />
  );
}

// ─── Section 2: SyncActionSection ───────────────────────────────────────────

function SyncActionSection({
  isSyncing,
  progress,
  displayResult,
  syncDisabled,
  activatingSync,
  onSync,
  onActivateSync,
  onDismissResult,
}: {
  isSyncing: boolean;
  progress: { processed: number; total: number; stats?: any } | null;
  displayResult: SyncResult['stats'] | null;
  syncDisabled: boolean;
  activatingSync: boolean;
  onSync: () => void;
  onActivateSync: () => void;
  onDismissResult: () => void;
}) {
  const { colors, commonStyles } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { t } = useTranslation();
  const fadeAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (progress || displayResult) {
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 300,
        useNativeDriver: true,
      }).start();
    } else {
      fadeAnim.setValue(0);
    }
  }, [!!progress, !!displayResult]);

  // State: Syncing with progress
  if (progress) {
    return (
      <Animated.View
        style={[
          commonStyles.card,
          { opacity: fadeAnim, transform: [{ translateY: fadeAnim.interpolate({ inputRange: [0, 1], outputRange: [10, 0] }) }] },
        ]}
      >
        <View style={commonStyles.rowBetween}>
          <ThemedText variant="rowTitle">{t('efactura.syncProgressTitle')}</ThemedText>
          <ThemedText variant="rowTitle" tabular>{progress.processed} / {progress.total}</ThemedText>
        </View>
        <AnimatedProgressBar processed={progress.processed} total={progress.total} />
        {progress.stats && (
          <View style={styles.syncResultGrid}>
            <SyncStatItem icon="document-text" color={colors.primary} label={t('efactura.syncNewInvoices')} value={progress.stats.newInvoices} />
            <SyncStatItem icon="people" color={colors.incoming} label={t('efactura.syncNewClients')} value={progress.stats.newClients} />
            <SyncStatItem icon="copy" color={colors.textSecondary} label={t('efactura.syncSkipped')} value={progress.stats.skippedDuplicates} />
            <SyncStatItem icon="cube" color={colors.warning} label={t('efactura.syncNewProducts')} value={progress.stats.newProducts} />
          </View>
        )}
      </Animated.View>
    );
  }

  // State: Result (persistent)
  if (displayResult) {
    return (
      <Animated.View
        style={[
          commonStyles.card,
          { opacity: fadeAnim, transform: [{ translateY: fadeAnim.interpolate({ inputRange: [0, 1], outputRange: [10, 0] }) }] },
        ]}
      >
        <View style={commonStyles.rowBetween}>
          <ThemedText variant="rowTitle">{t('efactura.syncResult')}</ThemedText>
          <IconButton icon="close" size={36} accessibilityLabel={t('common.close')} onPress={onDismissResult} />
        </View>
        <View style={styles.syncResultGrid}>
          <SyncStatItem icon="document-text" color={colors.primary} label={t('efactura.syncNewInvoices')} value={displayResult.newInvoices} />
          <SyncStatItem icon="people" color={colors.incoming} label={t('efactura.syncNewClients')} value={displayResult.newClients} />
          <SyncStatItem icon="copy" color={colors.textSecondary} label={t('efactura.syncSkipped')} value={displayResult.skippedDuplicates} />
          <SyncStatItem icon="alert-circle" color={colors.error} label={t('efactura.syncErrors')} value={displayResult.errors.length} />
        </View>
        <Button
          title={t('efactura.syncAgain')}
          variant="secondary"
          icon="sync"
          onPress={onSync}
          disabled={isSyncing}
          style={styles.syncAgain}
        />
      </Animated.View>
    );
  }

  // State: Idle, hero sync button (or activate sync when disabled)
  if (syncDisabled) {
    return (
      <View style={styles.block}>
        <Button
          title={t('efactura.activateSync')}
          icon="power"
          onPress={onActivateSync}
          loading={activatingSync}
          disabled={activatingSync}
        />
      </View>
    );
  }

  return (
    <View style={styles.block}>
      <Button
        title={isSyncing ? t('efactura.syncRunning') : t('efactura.syncNow')}
        icon="sync"
        onPress={onSync}
        disabled={isSyncing}
      />
    </View>
  );
}

// ─── Section 3: AlertsSection ───────────────────────────────────────────────

function AlertRow({ icon, tone, text, onPress, onDismiss }: {
  icon: keyof typeof Ionicons.glyphMap;
  tone: TextColor;
  text: string;
  onPress?: () => void;
  onDismiss?: () => void;
}) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { t } = useTranslation();
  const color = textColor(colors, tone);
  const content = (
    <>
      <Ionicons name={icon} size={20} color={color} />
      <ThemedText variant="rowTitle" color={tone} numberOfLines={3} style={styles.flex}>{text}</ThemedText>
      {onDismiss ? (
        <IconButton icon="close" size={36} accessibilityLabel={t('common.close')} onPress={onDismiss} />
      ) : (
        <Ionicons name="chevron-forward" size={16} color={color} />
      )}
    </>
  );
  if (!onPress) return <View style={styles.alertRow}>{content}</View>;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={text}
      style={({ pressed }) => [styles.alertRow, pressed && { backgroundColor: colors.surfaceVariant }]}
    >
      {content}
    </Pressable>
  );
}

function AlertsSection({
  tokenExpiringSoon,
  tokenDaysLeft,
  rejectedCount,
  syncError,
  hasExpiredTokens,
  onTokenPress,
  onRejectedPress,
  onDismissError,
}: {
  tokenExpiringSoon: boolean;
  tokenDaysLeft: number | null;
  rejectedCount: number;
  syncError: string | null;
  hasExpiredTokens: boolean;
  onTokenPress: () => void;
  onRejectedPress: () => void;
  onDismissError: () => void;
}) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { t } = useTranslation();

  const alerts: React.ReactNode[] = [];

  // A: Token expiry warning
  if (tokenExpiringSoon && tokenDaysLeft !== null) {
    alerts.push(
      <AlertRow key="token-warn" icon="warning-outline" tone="warning" onPress={onTokenPress}
        text={t('efactura.tokenExpiresIn', { count: tokenDaysLeft })} />,
    );
  }

  // B: Rejected invoices
  if (rejectedCount > 0) {
    alerts.push(
      <AlertRow key="rejected" icon="close-circle-outline" tone="error" onPress={onRejectedPress}
        text={t('efactura.rejectedCount', { count: rejectedCount })} />,
    );
  }

  // C: Sync error
  if (syncError) {
    alerts.push(
      <AlertRow key="sync-error" icon="alert-circle-outline" tone="error" text={syncError} onDismiss={onDismissError} />,
    );
  }

  // D: Expired tokens
  if (hasExpiredTokens && !tokenExpiringSoon) {
    alerts.push(
      <AlertRow key="expired-tokens" icon="key-outline" tone="error" onPress={onTokenPress}
        text={t('efactura.expiredTokens')} />,
    );
  }

  if (alerts.length === 0) return null;

  return <Section style={styles.block}>{alerts}</Section>;
}

// ─── Section 4: SyncActivityFeed ────────────────────────────────────────────

function SyncActivityFeed({
  entries,
  hasMore,
  loadingMore,
  onLoadMore,
  onViewAll,
  onItemPress,
}: {
  entries: SyncLogEntry[];
  hasMore: boolean;
  loadingMore: boolean;
  onLoadMore: () => void;
  onViewAll: () => void;
  onItemPress: (id: string) => void;
}) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { t } = useTranslation();

  return (
    <View style={styles.block}>
      <View style={styles.feedHeader}>
        <ThemedText variant="groupLabel" accessibilityRole="header" style={{ color: colors.onGroupedSecondary }}>
          {t('efactura.recentActivity')}
        </ThemedText>
        {entries.length > 0 && (
          <Button title={t('common.viewAll')} variant="ghost" size="sm" onPress={onViewAll} />
        )}
      </View>
      <Section>
        {entries.length === 0 ? (
          <EmptyState icon="sync-outline" title={t('efactura.noSyncActivity')} />
        ) : (
          [
            ...entries.map((entry) => (
              <SyncLogItem key={entry.id} entry={entry} onPress={() => onItemPress(entry.id)} />
            )),
            hasMore ? (
              <Button
                key="load-more"
                title={t('common.loadMore')}
                variant="ghost"
                onPress={onLoadMore}
                loading={loadingMore}
                disabled={loadingMore}
              />
            ) : null,
          ]
        )}
      </Section>
    </View>
  );
}

function SyncLogItem({ entry, onPress }: { entry: SyncLogEntry; onPress: () => void }) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { t } = useTranslation();
  const isIncoming = entry.direction === 'incoming';
  const counterparty = isIncoming ? entry.senderName : entry.receiverName;
  const dirColor = isIncoming ? colors.incoming : colors.outgoing;
  const subtitle = entry.syncedAt
    ? <DocSubtitle number={`#${entry.number}`} date={timeAgo(entry.syncedAt)} />
    : `#${entry.number}`;

  return (
    <ListRow
      onPress={onPress}
      title={counterparty ?? '—'}
      subtitle={subtitle}
      leading={
        <View style={[styles.logDirIcon, { backgroundColor: dirColor + '15' }]}>
          <Ionicons name={isIncoming ? 'arrow-down' : 'arrow-up'} size={14} color={dirColor} />
        </View>
      }
      trailing={
        <View style={styles.logItemRight}>
          <ThemedText variant="rowTitle" tabular>{formatMoney(entry.total, entry.currency)}</ThemedText>
          <ThemedText variant="footnote" color={invoiceStatusTone(entry.status)}>
            {t(`documentStatus.${entry.status}`)}
          </ThemedText>
        </View>
      }
    />
  );
}

// ─── Shared Components ──────────────────────────────────────────────────────

const SyncStatItem = memo(function SyncStatItem({ icon, color, label, value }: {
  icon: keyof typeof Ionicons.glyphMap;
  color: string;
  label: string;
  value: number | string;
}) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  return (
    <View style={styles.syncStatItem}>
      <Ionicons name={icon} size={18} color={color} />
      <ThemedText variant="rowTitle" tabular>{value}</ThemedText>
      <ThemedText variant="footnote">{label}</ThemedText>
    </View>
  );
});

function AnimatedProgressBar({ processed, total }: { processed: number; total: number }) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const animValue = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const pct = total > 0 ? processed / total : 0;
    Animated.timing(animValue, {
      toValue: pct,
      duration: 300,
      useNativeDriver: false,
    }).start();
  }, [processed, total]);

  const widthInterpolation = animValue.interpolate({
    inputRange: [0, 1],
    outputRange: ['0%', '100%'],
  });

  return (
    <View style={styles.progressBarContainer}>
      <Animated.View style={[styles.progressBarFill, { width: widthInterpolation }]} />
    </View>
  );
}

// ─── NoCompanyState ─────────────────────────────────────────────────────────

function NoCompanyState({ onAdd }: { onAdd: () => void }) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { t } = useTranslation();
  const benefit = (icon: keyof typeof Ionicons.glyphMap, text: string) => (
    <ListRow key={text} leading={<Ionicons name={icon} size={20} color={colors.primaryText} />} title={text} />
  );
  return (
    <ScrollView contentContainerStyle={styles.content}>
      <EmptyState
        icon="cloud-download-outline"
        title={t('efactura.connectTitle')}
        description={t('efactura.connectDesc')}
      />
      <Section style={styles.block}>
        {[
          benefit('shield-checkmark-outline', t('efactura.connectBenefit1')),
          benefit('sync-outline', t('efactura.connectBenefit2')),
          benefit('notifications-outline', t('efactura.connectBenefit3')),
          benefit('mail-outline', t('efactura.connectBenefit4')),
        ]}
      </Section>
      <View style={[styles.block, styles.noCompanyAction]}>
        <Button title={t('menu.addCompany')} icon="add-circle-outline" onPress={onAdd} />
        <ThemedText variant="footnote" style={styles.hint}>{t('efactura.addCompanyHint')}</ThemedText>
      </View>
    </ScrollView>
  );
}

// ─── Styles ─────────────────────────────────────────────────────────────────

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    content: { paddingBottom: spacing.xl },
    flex: { flex: 1 },
    block: { marginHorizontal: spacing.md, marginBottom: spacing.sm },
    heroHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.smd,
    },
    pulseDot: { width: 10, height: 10, borderRadius: 5 },
    progressBarContainer: {
      height: 6,
      backgroundColor: colors.borderLight,
      borderRadius: 3,
      marginTop: spacing.sm,
      marginBottom: spacing.md,
      overflow: 'hidden',
    },
    progressBarFill: { height: 6, backgroundColor: colors.primary, borderRadius: 3 },
    syncResultGrid: { flexDirection: 'row', justifyContent: 'space-around' },
    syncStatItem: { alignItems: 'center', gap: 2 },
    syncAgain: { marginTop: spacing.md },
    alertRow: {
      flexDirection: 'row',
      alignItems: 'center',
      minHeight: 44,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.smd,
      gap: spacing.smd,
    },
    feedHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginTop: spacing.sm,
      marginBottom: spacing.xs,
      marginHorizontal: spacing.md,
    },
    logDirIcon: {
      width: 28,
      height: 28,
      borderRadius: 14,
      justifyContent: 'center',
      alignItems: 'center',
    },
    logItemRight: { alignItems: 'flex-end', gap: 2 },
    noCompanyAction: { marginTop: spacing.md },
    hint: { textAlign: 'center', marginTop: spacing.sm },
  });
}
