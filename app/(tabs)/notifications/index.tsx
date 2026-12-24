import React, {useRef, useMemo } from 'react';
import {
  View,
  Pressable,
  StyleSheet,
} from 'react-native';
import { PullRefreshControl } from '../../../src/components/ui/PullRefreshControl';
import { FlashList, type FlashListRef } from '@shopify/flash-list';
import { showToast } from '../../../src/utils/feedback';
import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import i18n from '../../../src/i18n';
import { useRouter } from 'expo-router';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import { notificationApi } from '../../../src/api/notifications';
import { useAuthStore } from '../../../src/stores/authStore';
import { useCompanyStore } from '../../../src/stores/companyStore';
import { getApiBaseUrl, PAGINATION } from '../../../src/utils/constants';
import { LoadingScreen } from '../../../src/components/ui/LoadingScreen';
import { timeAgo } from '../../../src/utils/date';
import { spacing, borderRadius, type ThemeColors } from '../../../src/theme';
import { useTheme } from '../../../src/hooks/useTheme';
import { useTabPress } from '../../../src/hooks/useTabPress';
import { goBackOrRoot } from '../../../src/navigation/backNavigation';
import { Button, ListRow, ScreenHeader, Section, ThemedText, type TextColor } from '../../../src/components/ui';
import { EmptyState } from '../../../src/components/ui/EmptyState';
import { textColor } from '../../../src/components/ui/ThemedText';
import { isPathAvailable } from '../../../src/utils/moduleRoutes';
import type { Notification } from '../../../src/types';

function interpolate(template: string, params: Record<string, string | number>): string {
  return template.replace(/\{\{(\w+)\}\}/g, (_, k: string) => {
    const v = params[k];
    return v === undefined || v === null ? '' : String(v);
  });
}

function lookupBackendMessage(key: string): string | null {
  const bundle = i18n.getResourceBundle(i18n.language, 'translation') as Record<string, any> | undefined;
  const messages = bundle?.backendMessages as Record<string, string> | undefined;
  return typeof messages?.[key] === 'string' ? messages[key] : null;
}

function resolveNotificationTitle(item: Notification, _t: (key: string, params?: Record<string, string>) => string): string {
  const key = (item.data as Record<string, any>)?.titleKey as string | undefined;
  if (key) {
    const raw = lookupBackendMessage(key);
    if (raw) {
      const titleParams = ((item.data as Record<string, any>)?.titleParams as Record<string, string>) || {};
      const messageParams = ((item.data as Record<string, any>)?.messageParams as Record<string, string>) || {};
      return interpolate(raw, { ...messageParams, ...titleParams });
    }
  }
  return item.title;
}

function resolveNotificationMessage(item: Notification, _t: (key: string, params?: Record<string, string>) => string): string {
  const key = (item.data as Record<string, any>)?.messageKey as string | undefined;
  if (key) {
    const raw = lookupBackendMessage(key);
    if (raw) {
      const messageParams = ((item.data as Record<string, any>)?.messageParams as Record<string, string>) || {};
      return interpolate(raw, messageParams);
    }
  }
  return item.message;
}

function getNotificationIconMap(colors: ThemeColors): Record<string, { name: keyof typeof Ionicons.glyphMap; color: string }> {
  return {
    'efactura.new_documents': { name: 'cloud-download-outline', color: colors.success },
    'invoice.validated': { name: 'checkmark-circle-outline', color: colors.success },
    'invoice.rejected': { name: 'close-circle-outline', color: colors.error },
    'invoice.overdue': { name: 'alert-outline', color: colors.warning },
    'invoice.due_today': { name: 'calendar-outline', color: colors.warning },
    'invoice.due_soon': { name: 'calendar-outline', color: colors.warning },
    'fiscal.deadline': { name: 'calendar-number-outline', color: colors.warning },
    'declaration.draft_ready': { name: 'document-text-outline', color: colors.primary },
    'declaration.payment_due': { name: 'cash-outline', color: colors.warning },
    'declaration.accepted': { name: 'checkmark-circle-outline', color: colors.success },
    'declaration.rejected': { name: 'close-circle-outline', color: colors.error },
    'declaration.retry_exhausted': { name: 'cloud-offline-outline', color: colors.error },
    'spv.unpaid_balance': { name: 'warning-outline', color: colors.error },
    'expiry.due': { name: 'car-outline', color: colors.warning },
    'sync.completed': { name: 'sync-outline', color: colors.success },
    'sync.error': { name: 'alert-circle-outline', color: colors.error },
    'token.expiring_soon': { name: 'time-outline', color: colors.warning },
    'token.refresh_failed': { name: 'key-outline', color: colors.error },
    'token.missing': { name: 'key-outline', color: colors.error },
    'export_ready': { name: 'archive-outline', color: colors.info },
    'payment.received': { name: 'cash-outline', color: colors.success },
  };
}

function getDefaultNotificationIcon(colors: ThemeColors) {
  return { name: 'notifications-outline' as keyof typeof Ionicons.glyphMap, color: colors.primary };
}

function getNotificationRoute(item: Notification): string | null {
  const data = item.data as Record<string, unknown> | null;
  const invoiceId = data?.invoiceId as string | undefined;
  if (invoiceId && item.type.startsWith('invoice.')) return `/invoices/${invoiceId}`;
  if (item.type === 'payment.received' && invoiceId) return `/invoices/${invoiceId}`;
  if (item.type === 'spv.document_received') {
    const documentId = data?.documentId as string | undefined;
    return documentId ? `/spv/${documentId}` : '/spv';
  }
  if (item.type === 'spv.new_documents') return '/spv';
  if (item.type === 'spv.unpaid_balance') {
    const documentId = data?.documentId as string | undefined;
    return documentId ? `/spv/${documentId}` : '/spv';
  }
  if (item.type === 'efactura.new_documents') return '/efactura';
  if (item.type === 'fiscal.deadline') return '/menu/fiscal-calendar';
  if (item.type.startsWith('declaration.')) {
    const declarationId = data?.declarationId as string | undefined;
    return declarationId ? `/menu/declarations/${declarationId}` : '/menu/declarations';
  }
  if (item.type === 'expiry.due') {
    const vehicleId = data?.vehicleId as string | undefined;
    return vehicleId ? `/menu/vehicles/${vehicleId}` : '/menu/vehicles';
  }
  if (item.type === 'sync.error' || item.type === 'sync.completed') return '/efactura';
  if (item.type === 'token.expiring_soon' || item.type === 'token.refresh_failed' || item.type === 'token.missing') return '/efactura/anaf-token';
  return null;
}

export default function NotificationsScreen() {
  const { colors, commonStyles } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { t } = useTranslation();
  const router = useRouter();
  const queryClient = useQueryClient();
  const flatListRef = useRef<FlashListRef<any>>(null);

  const { data, isLoading, isError, isFetchingNextPage, isRefetching, fetchNextPage, hasNextPage, refetch } = useInfiniteQuery({
    queryKey: ['notifications'],
    queryFn: ({ pageParam = 1 }) =>
      notificationApi.list({ page: pageParam, limit: PAGINATION.DEFAULT_LIMIT }).then((r) => r.data),
    getNextPageParam: (lastPage) => {
      if (!lastPage?.total) return undefined;
      const totalPages = Math.ceil(lastPage.total / lastPage.limit);
      return lastPage.page < totalPages ? lastPage.page + 1 : undefined;
    },
    initialPageParam: 1,
    retry: false,
  });

  const markAllReadMutation = useMutation({
    mutationFn: () => notificationApi.markAllRead(),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
      queryClient.invalidateQueries({ queryKey: ['unreadCount'] });
    },
    onError: () => showToast.error(t('error.generic')),
  });

  const markReadMutation = useMutation({
    mutationFn: (id: string) => notificationApi.markRead(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
      queryClient.invalidateQueries({ queryKey: ['unreadCount'] });
    },
    onError: () => showToast.error(t('error.generic')),
  });

  const notifications = data?.pages.flatMap((p) => p.data) ?? [];
  const { onScroll } = useTabPress('notifications', flatListRef, refetch);

  async function handleNotificationPress(item: Notification) {
    // Mark as read
    if (!item.isRead) markReadMutation.mutate(item.id);

    // Handle downloadable notifications (e.g. ZIP export)
    const downloadUrl = (item.data as Record<string, unknown> | null)?.downloadUrl as string | undefined;
    const filename = ((item.data as Record<string, unknown> | null)?.filename as string) || 'export.zip';
    if (downloadUrl) {
      try {
        const token = useAuthStore.getState().token;
        const companyId = useCompanyStore.getState().selectedCompanyId;
        const baseUrl = getApiBaseUrl();
        const fileUri = `${FileSystem.cacheDirectory}${filename}`;

        const result = await FileSystem.downloadAsync(
          `${baseUrl}${downloadUrl}`,
          fileUri,
          {
            headers: {
              ...(token ? { Authorization: `Bearer ${token}` } : {}),
              ...(companyId ? { 'X-Company': companyId } : {}),
            },
          },
        );

        if (result.status === 200) {
          const canShare = await Sharing.isAvailableAsync();
          if (canShare) {
            await Sharing.shareAsync(result.uri, { mimeType: 'application/zip', UTI: 'com.pkware.zip-archive' });
          }
        } else {
          showToast.error(t('error.generic'));
        }
      } catch (err) {
        console.warn('[Download notification file]', err);
        showToast.error(t('error.generic'));
      }
      return;
    }

    // Navigate to the relevant screen
    // A notification about a module the company turned off only gets marked as read.
    const route = getNotificationRoute(item);
    if (route && isPathAvailable(route, useCompanyStore.getState().currentCompany()?.enabledModules)) {
      router.push(route as any);
    }
  }

  if (isLoading) return <LoadingScreen />;

  const header = (
    <ScreenHeader
      title={t('notifications.title')}
      onBack={() => goBackOrRoot(router, '/(tabs)')}
      backLabel={t('common.back')}
      actions={!isError && notifications.length > 0 ? (
        <Button
          title={t('notifications.markAllRead')}
          variant="ghost"
          size="sm"
          loading={markAllReadMutation.isPending}
          onPress={() => markAllReadMutation.mutate()}
          accessibilityLabel={t('notifications.markAllRead')}
        />
      ) : undefined}
    />
  );

  // If API returns error (endpoints not yet available), show empty state
  if (isError) {
    return (
      <View style={commonStyles.screen}>
        {header}
        <NoNotificationsState />
      </View>
    );
  }

  return (
    <View style={commonStyles.screen}>
      {header}

      <FlashList
        ref={flatListRef}
        data={notifications}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        ListEmptyComponent={<NoNotificationsState />}
        onEndReached={() => { if (hasNextPage && !isFetchingNextPage) fetchNextPage(); }}
        onEndReachedThreshold={0.5}
        onScroll={onScroll}
        scrollEventThrottle={16}
        refreshControl={<PullRefreshControl refreshing={isRefetching} onRefresh={refetch} />}
        renderItem={({ item, index }: { item: Notification; index: number }) => {
          const hasDownload = !!(item.data as Record<string, unknown> | null)?.downloadUrl;
          const iconInfo = getNotificationIconMap(colors)[item.type] || getDefaultNotificationIcon(colors);
          const first = index === 0;
          const last = index === notifications.length - 1;
          const status = pushStatus(item, t);
          return (
            <Pressable
              onPress={() => handleNotificationPress(item)}
              accessibilityRole="button"
              style={({ pressed }) => [
                styles.row,
                first && styles.rowFirst,
                last && styles.rowLast,
                pressed && { backgroundColor: colors.surfaceVariant },
              ]}
            >
              {!first ? <View style={styles.separator} /> : null}
              <View style={styles.rowInner}>
                <View style={styles.dotSlot}>
                  {!item.isRead ? <View style={styles.unreadDot} accessibilityLabel={t('notifications.unread')} /> : null}
                </View>
                <View style={[styles.iconWrap, { backgroundColor: iconInfo.color + '14' }]}>
                  <Ionicons name={iconInfo.name} size={20} color={item.isRead ? colors.textTertiary : iconInfo.color} />
                </View>
                <View style={styles.notifContent}>
                  <ThemedText variant="rowTitle" numberOfLines={2}>
                    {resolveNotificationTitle(item, t)}
                  </ThemedText>
                  <ThemedText variant="footnote" numberOfLines={2}>{resolveNotificationMessage(item, t)}</ThemedText>
                  <View style={styles.notifFooter}>
                    <ThemedText variant="footnote">{timeAgo(item.sentAt)}</ThemedText>
                    {hasDownload ? (
                      <View style={styles.downloadRow}>
                        <Ionicons name="download-outline" size={14} color={colors.primaryText} />
                        <ThemedText variant="footnote" color="primary">{t('notifications.download')}</ThemedText>
                      </View>
                    ) : getNotificationRoute(item) ? (
                      <ThemedText variant="footnote" color="primary">{t('notifications.seeDetails')}</ThemedText>
                    ) : null}
                  </View>
                  {status ? (
                    <View style={styles.pushStatusRow}>
                      <Ionicons name={status.icon} size={12} color={textColor(colors, status.tone)} />
                      <ThemedText variant="footnote" color={status.tone} numberOfLines={1}>
                        {status.label}
                      </ThemedText>
                    </View>
                  ) : null}
                </View>
              </View>
            </Pressable>
          );
        }}
      />
    </View>
  );
}

type PushStatus = { label: string; icon: keyof typeof Ionicons.glyphMap; tone: TextColor };

/**
 * Pick a small "delivered / muted / failed" line for a notification, or null
 * when the notification didn't have a push attempt to talk about.
 */
function pushStatus(
  n: Notification,
  t: (key: string, params?: Record<string, unknown>) => string,
): PushStatus | null {
  const p = n.push;
  if (!p) return null;
  if (p.skippedReason === 'quiet_hours') {
    return { label: t('notifications.push.skippedQuietHours'), icon: 'moon-outline', tone: 'tertiary' };
  }
  if (p.skippedReason === 'no_devices') {
    return { label: t('notifications.push.skippedNoDevices'), icon: 'phone-portrait-outline', tone: 'tertiary' };
  }
  if (!p.attempted) return null;
  if (p.sentAt) {
    return { label: t('notifications.push.delivered'), icon: 'checkmark-circle-outline', tone: 'success' };
  }
  if (p.error) {
    return { label: t('notifications.push.failed'), icon: 'alert-circle-outline', tone: 'warning' };
  }
  return null;
}

function NoNotificationsState() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  return (
    <View style={{ paddingHorizontal: spacing.md }}>
      <EmptyState
        icon="notifications-outline"
        title={t('notifications.empty')}
        description="Vei primi notificări când apar facturi noi, se finalizează sincronizări sau exporturi."
      />
      <Section>
        <ListRow leading={<Ionicons name="document-text-outline" size={20} color={colors.primary} />} title="Facturi noi sincronizate" />
        <ListRow leading={<Ionicons name="checkmark-done-outline" size={20} color={colors.primary} />} title="Exporturi finalizate" />
        <ListRow leading={<Ionicons name="warning-outline" size={20} color={colors.primary} />} title="Alerte token ANAF" />
      </Section>
    </View>
  );
}


function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    list: { paddingBottom: spacing.xl },
    row: {
      backgroundColor: colors.surface,
      marginHorizontal: spacing.md,
      overflow: 'hidden',
    },
    rowFirst: { borderTopLeftRadius: borderRadius.group, borderTopRightRadius: borderRadius.group },
    rowLast: { borderBottomLeftRadius: borderRadius.group, borderBottomRightRadius: borderRadius.group },
    separator: {
      height: StyleSheet.hairlineWidth,
      backgroundColor: colors.separator,
      marginLeft: spacing.md,
    },
    rowInner: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      paddingVertical: spacing.smd,
      paddingRight: spacing.md,
    },
    dotSlot: { width: spacing.md, alignItems: 'center', paddingTop: spacing.smd },
    unreadDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.primary },
    iconWrap: {
      width: 36,
      height: 36,
      borderRadius: 18,
      alignItems: 'center',
      justifyContent: 'center',
      marginRight: spacing.smd,
    },
    notifContent: { flex: 1, gap: 2 },
    notifFooter: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginTop: 2,
    },
    downloadRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
    pushStatusRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 },
  });
}
