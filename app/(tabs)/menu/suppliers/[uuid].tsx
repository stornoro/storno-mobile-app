import React, { useState } from 'react';
import { View, FlatList, StyleSheet } from 'react-native';
import { PullRefreshControl } from '../../../../src/components/ui/PullRefreshControl';
import { showToast, confirm } from '../../../../src/utils/feedback';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useQuery, useInfiniteQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { supplierApi } from '../../../../src/api/suppliers';
import { RelatedCard } from '../../../../src/components/shared/RelatedCard';
import { PAGINATION } from '../../../../src/utils/constants';
import { SupplierInsightsSection, supplierInsightsKey } from '../../../../src/components/insights/SupplierInsightsSection';
import { SupplierFormModal } from '../../../../src/components/suppliers/SupplierFormModal';
import { ActionButton } from '../../../../src/components/ui/ActionButton';
import { ErrorScreen } from '../../../../src/components/ui/ErrorScreen';
import { KeyValueRow } from '../../../../src/components/ui/KeyValueRow';
import { Section } from '../../../../src/components/ui/Section';
import { SkeletonCard } from '../../../../src/components/ui/Skeleton';
import { ThemedText } from '../../../../src/components/ui/ThemedText';
import {
  CopyableRow,
  DetailHeader,
  DetailSkeletonFrame,
  DocHistoryItem,
  MainActionRow,
  SECTION_GAP,
  useDetailBottomInset,
  type MainAction,
} from '../../../../src/components/shared/DetailBlocks';
import { formatDate } from '../../../../src/utils/date';
import { invoiceTone } from '../../../../src/utils/detailStatus';
import { spacing } from '../../../../src/theme';
import { useTheme } from '../../../../src/hooks/useTheme';
import type { SupplierDetailResponse } from '../../../../src/types';
import { usePermissions } from '../../../../src/hooks/usePermissions';
import { P } from '../../../../src/utils/permissions';

const INVOICE_LIMIT = PAGINATION.DEFAULT_LIMIT;

export default function SupplierDetailScreen() {
  const { colors } = useTheme();
  const { uuid } = useLocalSearchParams<{ uuid: string }>();
  const { t } = useTranslation();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { can } = usePermissions();
  const bottomInset = useDetailBottomInset();

  const [editModalVisible, setEditModalVisible] = useState(false);

  // Fetch supplier detail
  const { data: supplierData, isLoading, isError, refetch: refetchSupplier } = useQuery({
    queryKey: ['supplier', uuid],
    queryFn: () => supplierApi.detail(uuid!, { page: 1, limit: INVOICE_LIMIT }).then((r) => r.data),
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
    queryKey: ['supplier-invoices', uuid],
    queryFn: ({ pageParam = 1 }) =>
      supplierApi.detail(uuid!, { page: pageParam, limit: INVOICE_LIMIT }).then((r) => ({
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

  if (isLoading) {
    return (
      <DetailSkeletonFrame>
        <SkeletonCard lines={2} />
        <SkeletonCard lines={4} />
        <SkeletonCard lines={3} />
      </DetailSkeletonFrame>
    );
  }

  if (isError || !supplierData) return <ErrorScreen onRetry={refetchSupplier} />;

  const supplier = 'supplier' in supplierData ? (supplierData as SupplierDetailResponse).supplier : supplierData;

  async function handleEdit(payload: Record<string, any>) {
    await supplierApi.update(uuid!, payload);
    setEditModalVisible(false);
    queryClient.invalidateQueries({ queryKey: ['supplier', uuid] });
    queryClient.invalidateQueries({ queryKey: ['supplier-invoices', uuid] });
    queryClient.invalidateQueries({ queryKey: ['suppliers'] });
  }

  async function handleDelete() {
    if (await confirm({
      title: t('suppliers.deleteSupplier'),
      message: t('suppliers.deleteSupplierConfirm') + '\n\n' + t('suppliers.deleteSupplierNote'),
      confirmLabel: t('common.delete'),
      destructive: true,
    })) {
      try {
        await supplierApi.remove(uuid!);
        queryClient.invalidateQueries({ queryKey: ['suppliers'] });
        router.back();
      } catch {
        showToast.error(t('common.error'), t('error.generic'));
      }
    }
  }

  function onRefresh() {
    refetchSupplier();
    refetchInvoices();
    queryClient.invalidateQueries({ queryKey: supplierInsightsKey(uuid!) });
  }

  const canEdit = can(P.CLIENT_EDIT);
  const canDelete = can(P.CLIENT_DELETE);

  const mainActions: MainAction[] = canEdit
    ? [{ title: t('common.edit'), icon: 'pencil-outline', onPress: () => setEditModalVisible(true) }]
    : [];

  const ListHeader = () => (
    <View>
      <DetailHeader title={supplier.name} />

      <MainActionRow actions={mainActions} />

      <Section style={SECTION_GAP}>
        {supplier.cif ? <CopyableRow label={t('suppliers.cif')} value={supplier.cif} /> : null}
        {supplier.vatCode ? <KeyValueRow label={t('suppliers.vatCode')} value={supplier.vatCode} /> : null}
        <KeyValueRow label={t('suppliers.isVatPayer')} value={supplier.isVatPayer ? t('common.yes') : t('common.no')} />
        {supplier.registrationNumber ? <KeyValueRow label={t('suppliers.registrationNumber')} value={supplier.registrationNumber} /> : null}
      </Section>

      <Section title={t('common.address')}>
        {supplier.address ? <KeyValueRow label={t('common.address')} value={supplier.address} /> : null}
        {supplier.city ? <KeyValueRow label={t('common.city')} value={supplier.city} /> : null}
        {supplier.county ? <KeyValueRow label={t('common.county')} value={supplier.county} /> : null}
        <KeyValueRow label={t('common.country')} value={supplier.country} />
        {supplier.email ? <KeyValueRow label={t('common.email')} value={supplier.email} /> : null}
        {supplier.phone ? <KeyValueRow label={t('common.phone')} value={supplier.phone} /> : null}
      </Section>

      {(supplier.bankName || supplier.bankAccount) && (
        <Section style={SECTION_GAP}>
          {supplier.bankName ? <KeyValueRow label={t('suppliers.bankName')} value={supplier.bankName} /> : null}
          {supplier.bankAccount ? <CopyableRow label={t('suppliers.bankAccount')} value={supplier.bankAccount} /> : null}
        </Section>
      )}

      {supplier.notes ? (
        <Section style={SECTION_GAP}>
          <KeyValueRow label={t('suppliers.notes')} value={supplier.notes} />
        </Section>
      ) : null}

      <View style={{ marginTop: spacing.mdl }}>
        <SupplierInsightsSection supplierId={uuid!} />
      </View>

      <RelatedCard type="supplier" id={uuid!} exclude={['invoices', 'suppliers']} />

      {canDelete && (
        <Section style={SECTION_GAP}>
          <ActionButton icon="trash-outline" label={t('common.delete')} onPress={handleDelete} variant="destructive" />
        </Section>
      )}

      {/* Invoice history header */}
      {invoiceTotal > 0 && (
        <View style={styles.historyHeader}>
          <ThemedText variant="groupLabel" accessibilityRole="header">{t('clients.invoiceHistory')}</ThemedText>
          <ThemedText variant="footnote">{invoiceTotal} {t('clients.invoicesTotal')}</ThemedText>
        </View>
      )}
    </View>
  );

  const renderInvoice = ({ item: inv, index }: { item: any; index: number }) => (
    <DocHistoryItem
      index={index}
      count={invoices.length}
      number={inv.number}
      date={formatDate(inv.issueDate)}
      amount={inv.total}
      currency={inv.currency}
      statusLabel={t(`documentStatus.${inv.status}`, { defaultValue: inv.status })}
      tone={invoiceTone(inv.status)}
      onPress={() => router.push(`/(tabs)/invoices/${inv.id}`)}
    />
  );

  return (
    <View style={[styles.screen, { backgroundColor: colors.groupedBackground }]}>
      <FlatList
        data={invoices}
        renderItem={renderInvoice}
        keyExtractor={(item) => item.id}
        ListHeaderComponent={ListHeader()}
        ListFooterComponent={
          isFetchingNextPage ? (
            <View style={{ padding: spacing.md, alignItems: 'center' }}>
              <ThemedText variant="footnote">{t('common.loading')}...</ThemedText>
            </View>
          ) : null
        }
        onEndReached={() => { if (hasNextPage && !isFetchingNextPage) fetchNextPage(); }}
        onEndReachedThreshold={0.5}
        contentContainerStyle={{ paddingHorizontal: spacing.md, paddingTop: spacing.sm, paddingBottom: bottomInset }}
        refreshControl={<PullRefreshControl refreshing={false} onRefresh={onRefresh} />}
      />

      {/* Edit Modal */}
      <SupplierFormModal
        visible={editModalVisible}
        supplier={supplier}
        onClose={() => setEditModalVisible(false)}
        onSave={handleEdit}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  historyHeader: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    marginTop: spacing.mdl,
    marginBottom: spacing.sm,
    marginHorizontal: spacing.md,
  },
});
