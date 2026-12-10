import React from 'react';
import { useRouter } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { deliveryNoteApi } from '../../../src/api/deliveryNotes';
import { DeliveryNoteStatus } from '../../../src/types/enums';
import { formatDate } from '../../../src/utils/date';
import { deliveryNoteStatusTone } from '../../../src/utils/documentTone';
import { showToast } from '../../../src/utils/feedback';
import { usePermissions } from '../../../src/hooks/usePermissions';
import { P } from '../../../src/utils/permissions';
import type { DeliveryNote } from '../../../src/types';
import { DocumentListScreen, type DocumentRowModel } from '../../../src/components/lists/DocumentListScreen';
import type { SwipeAction } from '../../../src/components/lists/GroupedRow';

const CONVERTIBLE_STATUSES = [DeliveryNoteStatus.ISSUED];

const FILTERS: { key: string; label: string }[] = [
  { key: 'all', label: 'deliveryNotes.filterAll' },
  { key: DeliveryNoteStatus.DRAFT, label: 'deliveryNotes.filterDraft' },
  { key: DeliveryNoteStatus.ISSUED, label: 'deliveryNotes.filterIssued' },
  { key: DeliveryNoteStatus.CONVERTED, label: 'deliveryNotes.filterConverted' },
  { key: DeliveryNoteStatus.CANCELLED, label: 'deliveryNotes.filterCancelled' },
];

export default function DeliveryNotesScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { can } = usePermissions();

  async function handleConvert(item: DeliveryNote) {
    try {
      const result = await deliveryNoteApi.convert(item.id);
      showToast.success(t('deliveryNotes.convertSuccess'));
      queryClient.invalidateQueries({ queryKey: ['delivery-notes'] });
      if (result.data?.id) {
        router.push(`/(tabs)/invoices/${result.data.id}`);
      }
    } catch {
      showToast.error(t('error.generic'));
    }
  }

  function buildRow(item: DeliveryNote): DocumentRowModel {
    const swipeLeft: SwipeAction[] = CONVERTIBLE_STATUSES.includes(item.status as DeliveryNoteStatus)
      ? [{ key: 'convert', label: t('common.convert'), icon: 'swap-horizontal-outline', tone: 'success', onPress: () => handleConvert(item) }]
      : [];
    const swipeRight: SwipeAction[] = [
      {
        key: 'copy',
        label: t('common.copy'),
        icon: 'copy-outline',
        tone: 'primary',
        onPress: () => router.push(`/(tabs)/delivery-notes/new?copyOf=${item.id}`),
      },
    ];
    return {
      title: item.clientName || item.number,
      subtitle: `${item.number} · ${formatDate(item.issueDate)}`,
      total: item.total,
      currency: item.currency,
      status: t(`deliveryNoteStatus.${item.status}`),
      statusTone: deliveryNoteStatusTone(item.status),
      route: `/(tabs)/delivery-notes/${item.id}`,
      swipeLeft,
      swipeRight,
    };
  }

  return (
    <DocumentListScreen<DeliveryNote>
      queryKey="delivery-notes"
      fetchPage={(params) => deliveryNoteApi.list(params).then((r) => r.data)}
      title={t('deliveryNotes.title')}
      countText={(count) => t('deliveryNotes.noteCount', { count })}
      filters={FILTERS.map((f) => ({ key: f.key, label: t(f.label) }))}
      searchPlaceholder={t('deliveryNotes.searchPlaceholder')}
      newRoute="/(tabs)/delivery-notes/new"
      newLabel={t('deliveryNotes.newDeliveryNote')}
      canCreate={can(P.INVOICE_CREATE)}
      emptyIcon="cube-outline"
      emptyTitle={t('deliveryNotes.noDeliveryNotes')}
      emptyDescription={t('deliveryNotes.noDeliveryNotesDesc')}
      emptyFilteredTitle={t('deliveryNotes.noDeliveryNotes')}
      emptyFilteredDescription={t('deliveryNotes.noDeliveryNotesFilterDesc')}
      buildRow={buildRow}
    />
  );
}
