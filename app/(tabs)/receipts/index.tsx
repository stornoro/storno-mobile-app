import React from 'react';
import { useRouter } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { receiptApi } from '../../../src/api/receipts';
import { ReceiptStatus } from '../../../src/types/enums';
import { formatDate } from '../../../src/utils/date';
import { paymentMethodLabel, receiptStatusTone } from '../../../src/utils/documentTone';
import { showToast } from '../../../src/utils/feedback';
import { usePermissions } from '../../../src/hooks/usePermissions';
import { P } from '../../../src/utils/permissions';
import type { Receipt } from '../../../src/types';
import { DocumentListScreen, type DocumentRowModel } from '../../../src/components/lists/DocumentListScreen';
import type { SwipeAction } from '../../../src/components/lists/GroupedRow';

const CONVERTIBLE_STATUSES = [ReceiptStatus.ISSUED];

const FILTERS: { key: string; label: string }[] = [
  { key: 'all', label: 'receipts.filterAll' },
  { key: ReceiptStatus.DRAFT, label: 'receipts.filterDraft' },
  { key: ReceiptStatus.ISSUED, label: 'receipts.filterIssued' },
  { key: ReceiptStatus.INVOICED, label: 'receipts.filterInvoiced' },
  { key: ReceiptStatus.CANCELLED, label: 'receipts.filterCancelled' },
];

export default function ReceiptsScreen() {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { can } = usePermissions();

  async function handleConvert(item: Receipt) {
    try {
      const result = await receiptApi.convert(item.id);
      showToast.success(t('receipts.convertSuccess'));
      queryClient.invalidateQueries({ queryKey: ['receipts'] });
      if (result.data?.id) {
        router.push(`/(tabs)/invoices/${result.data.id}`);
      }
    } catch {
      showToast.error(t('error.generic'));
    }
  }

  function buildRow(item: Receipt): DocumentRowModel {
    const swipeLeft: SwipeAction[] = CONVERTIBLE_STATUSES.includes(item.status as ReceiptStatus)
      ? [{ key: 'convert', label: t('common.convert'), icon: 'swap-horizontal-outline', tone: 'success', onPress: () => handleConvert(item) }]
      : [];
    const swipeRight: SwipeAction[] = [
      {
        key: 'copy',
        label: t('common.copy'),
        icon: 'copy-outline',
        tone: 'primary',
        onPress: () => router.push(`/(tabs)/receipts/new?copyOf=${item.id}`),
      },
    ];
    const method = item.paymentMethod
      ? ` · ${paymentMethodLabel(t as never, (key) => i18n.exists(key), item.paymentMethod)}`
      : '';
    const party = item.clientName || item.customerName;
    return {
      title: party || item.number,
      subtitle: `${item.number} · ${formatDate(item.issueDate)}${method}`,
      total: item.total,
      currency: item.currency,
      status: t(`receiptStatus.${item.status}`),
      statusTone: receiptStatusTone(item.status),
      route: `/(tabs)/receipts/${item.id}`,
      swipeLeft,
      swipeRight,
    };
  }

  return (
    <DocumentListScreen<Receipt>
      queryKey="receipts"
      fetchPage={(params) => receiptApi.list(params).then((r) => r.data)}
      title={t('receipts.title')}
      countText={(count) => t('receipts.receiptCount', { count })}
      filters={FILTERS.map((f) => ({ key: f.key, label: t(f.label) }))}
      searchPlaceholder={t('common.search')}
      newRoute="/(tabs)/receipts/new"
      newLabel={t('receipts.newReceipt')}
      canCreate={can(P.INVOICE_CREATE)}
      emptyIcon="receipt-outline"
      emptyTitle={t('receipts.noReceipts')}
      emptyDescription={t('receipts.noReceiptsDesc')}
      emptyFilteredTitle={t('receipts.noReceipts')}
      emptyFilteredDescription={t('common.noResults')}
      buildRow={buildRow}
    />
  );
}
