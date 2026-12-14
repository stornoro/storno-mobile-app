import React, {useState, useRef, useMemo } from 'react';
import { View, Pressable, StyleSheet } from 'react-native';
import { PullRefreshControl } from '../../../src/components/ui/PullRefreshControl';
import { FlashList, type FlashListRef } from '@shopify/flash-list';
import { useTabPress } from '../../../src/hooks/useTabPress';
import { useInfiniteQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { efacturaApi } from '../../../src/api/efactura';
import { PAGINATION } from '../../../src/utils/constants';
import { useCompanyStore } from '../../../src/stores/companyStore';
import { EmptyState } from '../../../src/components/ui/EmptyState';
import { LoadingScreen } from '../../../src/components/ui/LoadingScreen';
import { timeAgo } from '../../../src/utils/date';
import { spacing, borderRadius, type ThemeColors } from '../../../src/theme';
import { useTheme } from '../../../src/hooks/useTheme';
import { SegmentedControl, ThemedText, type TextColor } from '../../../src/components/ui';
import { textColor } from '../../../src/components/ui/ThemedText';
import type { EFacturaMessage } from '../../../src/types';

const MESSAGE_TYPES = [
  { key: null, label: 'efactura.filterAll' },
  { key: 'FACTURA PRIMITA', label: 'efactura.filterReceived' },
  { key: 'FACTURA TRIMISA', label: 'efactura.filterSent' },
  { key: 'ERORI FACTURA', label: 'efactura.filterErrors' },
] as const;

function getTypeIcon(type: string): keyof typeof Ionicons.glyphMap {
  switch (type) {
    case 'FACTURA PRIMITA': return 'arrow-down-circle-outline';
    case 'FACTURA TRIMISA': return 'arrow-up-circle-outline';
    case 'ERORI FACTURA': return 'alert-circle-outline';
    default: return 'mail-outline';
  }
}

function getTypeColor(type: string, colors: ThemeColors): string {
  switch (type) {
    case 'FACTURA PRIMITA': return colors.incoming;
    case 'FACTURA TRIMISA': return colors.outgoing;
    case 'ERORI FACTURA': return colors.error;
    default: return colors.textSecondary;
  }
}

function getTypeLabel(type: string, t: (key: string) => string): string {
  switch (type) {
    case 'FACTURA PRIMITA': return t('efactura.msgTypeReceived');
    case 'FACTURA TRIMISA': return t('efactura.msgTypeSent');
    case 'ERORI FACTURA': return t('efactura.msgTypeError');
    default: return type;
  }
}

function getStatusTone(status: string): TextColor {
  switch (status) {
    case 'processed': return 'success';
    case 'error': return 'error';
    default: return 'secondary';
  }
}

function getStatusLabel(status: string, t: (key: string) => string): string {
  switch (status) {
    case 'processed': return t('efactura.msgStatusProcessed');
    case 'error': return t('efactura.msgStatusError');
    case 'received': return t('efactura.msgStatusReceived');
    case 'expired': return t('efactura.msgStatusExpired');
    default: return status;
  }
}

export default function MessagesScreen() {
  const { colors, commonStyles } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { t } = useTranslation();
  const router = useRouter();
  const selectedCompanyId = useCompanyStore((s) => s.selectedCompanyId);
  const [typeFilter, setTypeFilter] = useState<string | null>(null);
  const flatListRef = useRef<FlashListRef<any>>(null);

  const { data, isLoading, isFetchingNextPage, isRefetching, fetchNextPage, hasNextPage, refetch } = useInfiniteQuery({
    queryKey: ['efacturaMessages', selectedCompanyId, typeFilter],
    queryFn: ({ pageParam = 1 }) =>
      efacturaApi.messages({
        page: pageParam,
        limit: PAGINATION.DEFAULT_LIMIT,
        ...(typeFilter ? { messageType: typeFilter } : {}),
      }).then((r) => r.data),
    getNextPageParam: (lastPage) => {
      const totalPages = Math.ceil(lastPage.total / lastPage.limit);
      return lastPage.page < totalPages ? lastPage.page + 1 : undefined;
    },
    initialPageParam: 1,
    enabled: !!selectedCompanyId,
  });

  const messages = data?.pages.flatMap((p) => p.data) ?? [];
  const totalCount = data?.pages[0]?.total ?? 0;
  const { onScroll } = useTabPress('efactura', flatListRef, refetch);

  if (isLoading) return <LoadingScreen />;

  return (
    <View style={commonStyles.screen}>
      <View style={styles.filterRow}>
        <SegmentedControl
          options={MESSAGE_TYPES.map((mt) => ({
            value: mt.key ?? 'all',
            label: mt.key === null && totalCount > 0 ? `${t(mt.label)} (${totalCount})` : t(mt.label),
          }))}
          value={typeFilter ?? 'all'}
          onChange={(v) => setTypeFilter(v === 'all' ? null : v)}
        />
      </View>

      <FlashList
        ref={flatListRef}
        data={messages}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        ListEmptyComponent={<EmptyState icon="mail-outline" title={t('efactura.noMessages')} />}
        onEndReached={() => { if (hasNextPage && !isFetchingNextPage) fetchNextPage(); }}
        onEndReachedThreshold={0.5}
        onScroll={onScroll}
        scrollEventThrottle={16}
        refreshControl={<PullRefreshControl refreshing={isRefetching} onRefresh={refetch} />}
        renderItem={({ item, index }) => (
          <MessageItem message={item} router={router} first={index === 0} last={index === messages.length - 1} />
        )}
      />
    </View>
  );
}

function MessageItem({ message, router, first, last }: { message: EFacturaMessage; router: any; first: boolean; last: boolean }) {
  const idLabel = useCompanyStore((s) => (s.currentCompany()?.isIndividual ? 'CNP' : 'CIF'));
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { t } = useTranslation();
  const typeColor = getTypeColor(message.messageType, colors);
  const hasInvoice = message.invoice?.id;

  function handlePress() {
    if (hasInvoice) {
      router.push(`/(tabs)/invoices/${message.invoice!.id}`);
    }
  }

  return (
    <Pressable
      style={({ pressed }) => [
        styles.row,
        first && styles.rowFirst,
        last && styles.rowLast,
        pressed && hasInvoice ? { backgroundColor: colors.surfaceVariant } : null,
      ]}
      onPress={handlePress}
      disabled={!hasInvoice}
    >
      {!first ? <View style={styles.separator} /> : null}
      <View style={styles.rowInner}>
        <View style={styles.topRow}>
          <View style={[styles.typeIconWrap, { backgroundColor: typeColor + '15' }]}>
            <Ionicons name={getTypeIcon(message.messageType)} size={18} color={typeColor} />
          </View>
          <View style={styles.titleCol}>
            <ThemedText variant="rowTitle" numberOfLines={1}>
              {getTypeLabel(message.messageType, t)}
            </ThemedText>
            <ThemedText variant="footnote">{timeAgo(message.createdAt)}</ThemedText>
          </View>
          <ThemedText variant="footnote" color={getStatusTone(message.status)}>
            {getStatusLabel(message.status, t)}
          </ThemedText>
        </View>

        {hasInvoice && (
          <View style={styles.metaRow}>
            <Ionicons name="document-text-outline" size={14} color={colors.primaryText} />
            <ThemedText variant="footnote" color="primary" tabular>#{message.invoice!.number}</ThemedText>
          </View>
        )}

        {message.uploadId && (
          <View style={styles.metaRow}>
            <Ionicons name="cloud-upload-outline" size={13} color={colors.textTertiary} />
            <ThemedText variant="footnote">ID: {message.uploadId}</ThemedText>
          </View>
        )}

        {message.cif && (
          <View style={styles.metaRow}>
            <Ionicons name="business-outline" size={13} color={colors.textTertiary} />
            <ThemedText variant="footnote">{idLabel}: {message.cif}</ThemedText>
          </View>
        )}

        {message.details && (
          <View style={styles.metaRow}>
            <Ionicons name="information-circle-outline" size={14} color={colors.textSecondary} />
            <ThemedText variant="footnote" style={styles.flex} numberOfLines={3}>
              {message.details}
            </ThemedText>
          </View>
        )}

        {(message.messageType === 'ERORI FACTURA' || message.errorMessage) && (
          <View style={[styles.metaRow, styles.errorRow]}>
            <Ionicons name="warning" size={15} color={textColor(colors, 'error')} />
            <View style={styles.flex}>
              {message.errorMessage && (
                <ThemedText variant="footnote" color="error">{message.errorMessage}</ThemedText>
              )}
              {!message.errorMessage && message.messageType === 'ERORI FACTURA' && (
                <ThemedText variant="footnote" color="error">{t('efactura.msgTypeError')}</ThemedText>
              )}
            </View>
          </View>
        )}

        {hasInvoice && (
          <View style={styles.navigateHint}>
            <ThemedText variant="footnote" color="primary">{t('efactura.viewInvoice')}</ThemedText>
            <Ionicons name="chevron-forward" size={14} color={colors.primaryText} />
          </View>
        )}
      </View>
    </Pressable>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    filterRow: { paddingHorizontal: spacing.md, paddingVertical: spacing.sm },
    list: { paddingBottom: spacing.xl },
    flex: { flex: 1 },
    row: { backgroundColor: colors.surface, marginHorizontal: spacing.md, overflow: 'hidden' },
    rowFirst: { borderTopLeftRadius: borderRadius.group, borderTopRightRadius: borderRadius.group },
    rowLast: { borderBottomLeftRadius: borderRadius.group, borderBottomRightRadius: borderRadius.group },
    separator: { height: StyleSheet.hairlineWidth, backgroundColor: colors.separator, marginLeft: spacing.md },
    rowInner: { padding: spacing.md, gap: spacing.xs },
    topRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.smd },
    titleCol: { flex: 1 },
    typeIconWrap: {
      width: 38,
      height: 38,
      borderRadius: 19,
      alignItems: 'center',
      justifyContent: 'center',
    },
    metaRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
    errorRow: { alignItems: 'flex-start' },
    navigateHint: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: 2 },
  });
}
