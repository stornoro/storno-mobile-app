import React, { useState } from 'react';
import { View, FlatList, StyleSheet } from 'react-native';
import { PullRefreshControl } from '../../../../src/components/ui/PullRefreshControl';
import { showToast, confirm } from '../../../../src/utils/feedback';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useQuery, useInfiniteQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { clientApi } from '../../../../src/api/clients';
import { PAGINATION } from '../../../../src/utils/constants';
import { ClientInsightsSection, clientInsightsKey } from '../../../../src/components/insights/ClientInsightsSection';
import { ClientFormModal } from '../../../../src/components/clients/ClientFormModal';
import { ClientStatementCard } from '../../../../src/components/clients/ClientStatementCard';
import { RelatedCard } from '../../../../src/components/shared/RelatedCard';
import { ActionButton } from '../../../../src/components/ui/ActionButton';
import { ErrorScreen } from '../../../../src/components/ui/ErrorScreen';
import { Icon } from '../../../../src/components/ui/Icon';
import { IconButton } from '../../../../src/components/ui/IconButton';
import { KeyValueRow } from '../../../../src/components/ui/KeyValueRow';
import { SegmentedControl } from '../../../../src/components/ui/SegmentedControl';
import { Section } from '../../../../src/components/ui/Section';
import { SkeletonCard } from '../../../../src/components/ui/Skeleton';
import { ThemedText } from '../../../../src/components/ui/ThemedText';
import {
  CopyableRow,
  DetailHeader,
  DocHistoryItem,
  DetailSkeletonFrame,
  MainActionRow,
  SECTION_GAP,
  useDetailBottomInset,
  type MainAction,
} from '../../../../src/components/shared/DetailBlocks';
import { formatDate } from '../../../../src/utils/date';
import { deliveryNoteTone, invoiceTone, receiptTone } from '../../../../src/utils/detailStatus';
import { spacing, iconSizes } from '../../../../src/theme';
import { useTheme } from '../../../../src/hooks/useTheme';
import type { ClientDetailResponse } from '../../../../src/types';
import { usePermissions } from '../../../../src/hooks/usePermissions';
import { useModules, MODULE_KEYS } from '../../../../src/hooks/useModules';
import { P } from '../../../../src/utils/permissions';

const INVOICE_LIMIT = PAGINATION.DEFAULT_LIMIT;

type DocTab = 'invoices' | 'deliveryNotes' | 'receipts';

const STATUS_PREFIX: Record<DocTab, string> = {
  invoices: 'documentStatus',
  deliveryNotes: 'deliveryNoteStatus',
  receipts: 'receiptStatus',
};

export default function ClientDetailScreen() {
  const { colors } = useTheme();
  const { uuid } = useLocalSearchParams<{ uuid: string }>();
  const { t } = useTranslation();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { can } = usePermissions();
  const bottomInset = useDetailBottomInset();

  const [editModalVisible, setEditModalVisible] = useState(false);
  const [selectedTab, setActiveTab] = useState<DocTab>('invoices');
  const { isModuleEnabled } = useModules();

  // Fetch client detail (first page includes client info)
  const { data: clientData, isLoading: clientLoading, isError: clientError, refetch: refetchClient } = useQuery({
    queryKey: ['client', uuid],
    queryFn: () => clientApi.detail(uuid!, { page: 1, limit: INVOICE_LIMIT }).then((r) => r.data),
    enabled: !!uuid,
  });

  // Infinite scroll for invoices
  const {
    data: invoicePages,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
    refetch: refetchInvoices,
  } = useInfiniteQuery({
    queryKey: ['client-invoices', uuid],
    queryFn: ({ pageParam = 1 }) =>
      clientApi.detail(uuid!, { page: pageParam, limit: INVOICE_LIMIT }).then((r) => ({
        invoiceHistory: r.data.invoiceHistory ?? [],
        invoiceTotal: r.data.invoiceTotal ?? 0,
        page: pageParam,
      })),
    getNextPageParam: (lastPage) => {
      const totalPages = Math.ceil(lastPage.invoiceTotal / INVOICE_LIMIT);
      return lastPage.page < totalPages ? lastPage.page + 1 : undefined;
    },
    initialPageParam: 1,
    enabled: !!uuid,
  });

  const invoices = invoicePages?.pages.flatMap((p) => p.invoiceHistory) ?? [];
  const invoiceTotal = invoicePages?.pages[0]?.invoiceTotal ?? 0;

  const deliveryNotes = (clientData as ClientDetailResponse)?.deliveryNoteHistory ?? [];
  const deliveryNoteCount = (clientData as ClientDetailResponse)?.deliveryNoteCount ?? 0;
  const receipts = (clientData as ClientDetailResponse)?.receiptHistory ?? [];
  const receiptCount = (clientData as ClientDetailResponse)?.receiptCount ?? 0;

  if (clientLoading) {
    return (
      <DetailSkeletonFrame>
        <SkeletonCard lines={2} />
        <SkeletonCard lines={4} />
        <SkeletonCard lines={3} />
      </DetailSkeletonFrame>
    );
  }

  if (clientError || !clientData) return <ErrorScreen onRetry={refetchClient} />;

  const client = 'client' in clientData ? (clientData as ClientDetailResponse).client : clientData;

  // Delivery note and receipt tabs (lists, counts and create button) follow their modules.
  const tabs: { key: DocTab; label: string; count: number }[] = [
    { key: 'invoices', label: t('clients.invoiceHistory'), count: invoiceTotal },
    ...(isModuleEnabled(MODULE_KEYS.DELIVERY_NOTES) ? [{ key: 'deliveryNotes' as const, label: t('menu.deliveryNotes'), count: deliveryNoteCount }] : []),
    ...(isModuleEnabled(MODULE_KEYS.RECEIPTS) ? [{ key: 'receipts' as const, label: t('menu.receipts'), count: receiptCount }] : []),
  ];
  // A tab can vanish while it is open (module switched off): fall back to the invoices.
  const activeTab: DocTab = tabs.some((tab) => tab.key === selectedTab) ? selectedTab : 'invoices';

  async function handleEdit(payload: Record<string, any>) {
    await clientApi.update(uuid!, payload);
    setEditModalVisible(false);
    queryClient.invalidateQueries({ queryKey: ['client', uuid] });
    queryClient.invalidateQueries({ queryKey: ['client-invoices', uuid] });
    queryClient.invalidateQueries({ queryKey: ['clients'] });
  }

  async function handleDelete() {
    if (await confirm({
      title: t('clients.deleteClient'),
      message: t('clients.deleteClientConfirm') + '\n\n' + t('clients.deleteClientNote'),
      confirmLabel: t('common.delete'),
      destructive: true,
    })) {
      try {
        await clientApi.remove(uuid!);
        queryClient.invalidateQueries({ queryKey: ['clients'] });
        router.back();
      } catch {
        showToast.error(t('common.error'), t('error.generic'));
      }
    }
  }

  async function handleSyncInvoices() {
    if (await confirm({
      title: t('clients.syncInvoices'),
      message: t('clients.syncInvoicesConfirm') + '\n\n' + t('clients.syncInvoicesNote'),
      confirmLabel: t('clients.syncInvoices'),
    })) {
      try {
        const { data } = await clientApi.syncInvoices(uuid!);
        showToast.success(t('clients.syncInvoicesDone', { count: data.invoicesUpdated }));
        queryClient.invalidateQueries({ queryKey: ['client', uuid] });
        queryClient.invalidateQueries({ queryKey: ['client-invoices', uuid] });
        queryClient.invalidateQueries({ queryKey: ['invoices'] });
      } catch {
        showToast.error(t('clients.syncInvoicesError'));
      }
    }
  }

  function getNewDocRoute(): string {
    switch (activeTab) {
      case 'deliveryNotes': return '/(tabs)/delivery-notes/new';
      case 'receipts': return '/(tabs)/receipts/new';
      default: return '/(tabs)/invoices/new';
    }
  }

  function getNewDocLabel(): string {
    switch (activeTab) {
      case 'deliveryNotes': return t('deliveryNotes.newDeliveryNote');
      case 'receipts': return t('receipts.newReceipt');
      default: return t('invoices.create');
    }
  }

  function onRefresh() {
    refetchClient();
    refetchInvoices();
    queryClient.invalidateQueries({ queryKey: ['client-statement', uuid] });
    queryClient.invalidateQueries({ queryKey: clientInsightsKey(uuid!) });
  }

  // Get the active document list
  const activeDocuments = activeTab === 'invoices' ? invoices
    : activeTab === 'deliveryNotes' ? deliveryNotes
    : receipts;

  function getDocRoute(tab: DocTab, id: string) {
    switch (tab) {
      case 'invoices': return `/(tabs)/invoices/${id}`;
      case 'deliveryNotes': return `/(tabs)/delivery-notes/${id}`;
      case 'receipts': return `/(tabs)/receipts/${id}`;
    }
  }

  function toneFor(tab: DocTab, status: string) {
    if (tab === 'deliveryNotes') return deliveryNoteTone(status);
    if (tab === 'receipts') return receiptTone(status);
    return invoiceTone(status);
  }

  const canEdit = can(P.CLIENT_EDIT);
  const canDelete = can(P.CLIENT_DELETE);

  const mainActions: MainAction[] = [
    {
      title: t('invoices.create'),
      icon: 'add',
      onPress: () => router.push({ pathname: '/(tabs)/invoices/new', params: { clientId: client.id, clientName: client.name } } as any),
    },
    ...(canEdit ? [{ title: t('common.edit'), icon: 'pencil-outline' as const, onPress: () => setEditModalVisible(true) }] : []),
  ];

  const ListHeader = () => (
    <View>
      <DetailHeader
        eyebrow={client.type === 'company' ? t('clients.typeCompany') : t('clients.typeIndividual')}
        title={client.name}
        pills={client.overdueRemindersDisabled
          ? [{ tone: 'neutral', label: t('clients.overdueRemindersDisabledBadge'), icon: 'notifications-off-outline' }]
          : undefined}
      />

      <MainActionRow actions={mainActions} />

      <Section style={SECTION_GAP}>
        {client.cui ? <CopyableRow label={t('clients.cui')} value={client.cui} /> : null}
        {client.cnp ? <KeyValueRow label="CNP" value={client.cnp} /> : null}
        {client.vatCode ? (
          <KeyValueRow
            label={t('clients.vatCode')}
            value={`${client.vatCode}${client.viesValid === true ? ' ✓ VIES' : client.viesValid === false ? ' ✗ VIES' : ''}`}
          />
        ) : null}
        <KeyValueRow label={t('clients.isVatPayer')} value={client.isVatPayer ? t('common.yes') : t('common.no')} />
        {client.type === 'company' && client.registrationNumber ? (
          <KeyValueRow label={t('clients.registrationNumber')} value={client.registrationNumber} />
        ) : null}
      </Section>

      <Section title={t('common.address')}>
        {client.address ? <KeyValueRow label={t('common.address')} value={client.address} /> : null}
        {client.city ? <KeyValueRow label={t('common.city')} value={client.city} /> : null}
        {client.county ? <KeyValueRow label={t('common.county')} value={client.county} /> : null}
        <KeyValueRow label={t('common.country')} value={client.country} />
        {client.email ? <KeyValueRow label={t('common.email')} value={client.email} /> : null}
        {client.phone ? <KeyValueRow label={t('common.phone')} value={client.phone} /> : null}
      </Section>

      {(client.bankName || client.bankAccount) && (
        <Section style={SECTION_GAP}>
          {client.bankName ? <KeyValueRow label={t('clients.bankName')} value={client.bankName} /> : null}
          {client.bankAccount ? <CopyableRow label={t('clients.bankAccount')} value={client.bankAccount} /> : null}
        </Section>
      )}

      {/* Unpaid invoices, aging, statement by e-mail */}
      <ClientStatementCard clientId={uuid!} clientEmail={client.email} onAddEmail={canEdit ? () => setEditModalVisible(true) : undefined} />

      <View style={{ marginTop: spacing.mdl }}>
        <ClientInsightsSection clientId={uuid!} />
      </View>

      <RelatedCard type="client" id={uuid!} exclude={['invoices', 'clients']} />

      {(canEdit || canDelete) && (
        <>
          {canEdit && (
            <Section title={t('common.actions')}>
              <ActionButton icon="refresh-outline" label={t('clients.syncInvoices')} onPress={handleSyncInvoices} />
            </Section>
          )}
          {canDelete && (
            <Section style={SECTION_GAP}>
              <ActionButton icon="trash-outline" label={t('common.delete')} onPress={handleDelete} variant="destructive" />
            </Section>
          )}
        </>
      )}

      {/* Document tabs */}
      <View style={styles.tabRow}>
        {tabs.length > 1 ? <SegmentedControl
          style={styles.tabs}
          options={tabs.map((tab) => ({ value: tab.key, label: tab.count > 0 ? `${tab.label} ${tab.count}` : tab.label }))}
          value={activeTab}
          onChange={(v) => setActiveTab(v as DocTab)}
          accessibilityLabel={t('clients.invoiceHistory')}
        /> : <View style={styles.tabs} />}
        <IconButton
          icon="add"
          variant="filled"
          accessibilityLabel={getNewDocLabel()}
          onPress={() => router.push({ pathname: getNewDocRoute(), params: { clientId: client.id, clientName: client.name } } as any)}
        />
      </View>
    </View>
  );

  const renderDocument = ({ item, index }: { item: any; index: number }) => (
    <DocHistoryItem
      index={index}
      count={activeDocuments.length}
      number={item.number}
      date={formatDate(item.issueDate)}
      amount={item.total}
      currency={item.currency}
      statusLabel={t(`${STATUS_PREFIX[activeTab]}.${item.status}`, { defaultValue: item.status })}
      tone={toneFor(activeTab, item.status)}
      onPress={() => router.push(getDocRoute(activeTab, item.id) as any)}
    />
  );

  const showLoadMore = activeTab === 'invoices' && hasNextPage;

  return (
    <View style={[styles.screen, { backgroundColor: colors.groupedBackground }]}>
      <FlatList
        data={activeDocuments}
        renderItem={renderDocument}
        keyExtractor={(item) => `${activeTab}-${item.id}`}
        ListHeaderComponent={ListHeader()}
        ListEmptyComponent={
          <View style={styles.emptyDocs}>
            <Icon name="document-outline" size={iconSizes.lg + 8} color={colors.textTertiary} />
            <ThemedText variant="footnote" style={{ marginTop: spacing.xs }}>
              {activeTab === 'invoices' ? t('clients.noInvoices')
                : activeTab === 'deliveryNotes' ? t('deliveryNotes.noDeliveryNotes')
                : t('receipts.noReceipts')}
            </ThemedText>
          </View>
        }
        ListFooterComponent={
          isFetchingNextPage ? (
            <View style={{ padding: spacing.md, alignItems: 'center' }}>
              <ThemedText variant="footnote">{t('common.loading')}...</ThemedText>
            </View>
          ) : null
        }
        onEndReached={() => { if (showLoadMore && !isFetchingNextPage) fetchNextPage(); }}
        onEndReachedThreshold={0.5}
        contentContainerStyle={{ paddingHorizontal: spacing.md, paddingTop: spacing.sm, paddingBottom: bottomInset }}
        refreshControl={<PullRefreshControl refreshing={false} onRefresh={onRefresh} />}
      />

      {/* Edit Modal */}
      <ClientFormModal
        visible={editModalVisible}
        client={client}
        onClose={() => setEditModalVisible(false)}
        onSave={handleEdit}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  tabRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: spacing.mdl,
    marginBottom: spacing.sm,
    gap: spacing.sm,
  },
  tabs: { flex: 1 },
  emptyDocs: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.xl,
  },
});
