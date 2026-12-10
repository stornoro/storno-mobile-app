import React from 'react';
import { useRouter } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { proformaInvoiceApi } from '../../../src/api/proformaInvoices';
import { ProformaStatus } from '../../../src/types/enums';
import { formatDate } from '../../../src/utils/date';
import { proformaStatusTone } from '../../../src/utils/documentTone';
import { showToast } from '../../../src/utils/feedback';
import { usePermissions } from '../../../src/hooks/usePermissions';
import { P } from '../../../src/utils/permissions';
import type { ProformaInvoice } from '../../../src/types';
import { DocumentListScreen, type DocumentRowModel } from '../../../src/components/lists/DocumentListScreen';
import type { SwipeAction } from '../../../src/components/lists/GroupedRow';

const CONVERTIBLE_STATUSES = [ProformaStatus.SENT, ProformaStatus.ACCEPTED];

const FILTERS: { key: string; label: string }[] = [
  { key: 'all', label: 'proformaInvoices.filterAll' },
  { key: ProformaStatus.DRAFT, label: 'proformaInvoices.filterDraft' },
  { key: ProformaStatus.SENT, label: 'proformaInvoices.filterSent' },
  { key: ProformaStatus.ACCEPTED, label: 'proformaInvoices.filterAccepted' },
  { key: ProformaStatus.CONVERTED, label: 'proformaInvoices.filterConverted' },
  { key: ProformaStatus.REJECTED, label: 'proformaInvoices.filterRejected' },
  { key: ProformaStatus.CANCELLED, label: 'proformaInvoices.filterCancelled' },
  { key: ProformaStatus.EXPIRED, label: 'proformaInvoices.filterExpired' },
];

export default function ProformaInvoicesScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { can } = usePermissions();

  async function handleConvert(item: ProformaInvoice) {
    try {
      const result = await proformaInvoiceApi.convert(item.id);
      showToast.success(t('proformaInvoices.convertSuccess'));
      queryClient.invalidateQueries({ queryKey: ['proforma-invoices'] });
      if (result.data?.id) {
        router.push(`/(tabs)/invoices/${result.data.id}`);
      }
    } catch {
      showToast.error(t('error.generic'));
    }
  }

  function buildRow(item: ProformaInvoice): DocumentRowModel {
    const swipeLeft: SwipeAction[] = CONVERTIBLE_STATUSES.includes(item.status as ProformaStatus)
      ? [{ key: 'convert', label: t('common.convert'), icon: 'swap-horizontal-outline', tone: 'success', onPress: () => handleConvert(item) }]
      : [];
    const swipeRight: SwipeAction[] = [
      {
        key: 'copy',
        label: t('common.copy'),
        icon: 'copy-outline',
        tone: 'primary',
        onPress: () => router.push(`/(tabs)/proforma-invoices/new?copyOf=${item.id}`),
      },
    ];
    const validUntil = item.validUntil ? ` · ${formatDate(item.validUntil)}` : '';
    return {
      title: item.clientName || item.number,
      subtitle: `${item.number} · ${formatDate(item.issueDate)}${validUntil}`,
      total: item.total,
      currency: item.currency,
      status: t(`proformaStatus.${item.status}`),
      statusTone: proformaStatusTone(item.status),
      route: `/(tabs)/proforma-invoices/${item.id}`,
      swipeLeft,
      swipeRight,
    };
  }

  return (
    <DocumentListScreen<ProformaInvoice>
      queryKey="proforma-invoices"
      fetchPage={(params) => proformaInvoiceApi.list(params).then((r) => r.data)}
      title={t('proformaInvoices.title')}
      countText={(count) => t('proformaInvoices.proformaCount', { count })}
      filters={FILTERS.map((f) => ({ key: f.key, label: t(f.label) }))}
      searchPlaceholder={t('proformaInvoices.searchPlaceholder')}
      newRoute="/(tabs)/proforma-invoices/new"
      newLabel={t('proformaInvoices.newProforma')}
      canCreate={can(P.INVOICE_CREATE)}
      emptyIcon="document-text-outline"
      emptyTitle={t('proformaInvoices.noProformas')}
      emptyDescription={t('proformaInvoices.noProformasDesc')}
      emptyFilteredTitle={t('proformaInvoices.noProformas')}
      emptyFilteredDescription={t('proformaInvoices.noProformasFilterDesc')}
      steps={[t('proformaInvoices.step1'), t('proformaInvoices.step2'), t('proformaInvoices.step3')]}
      buildRow={buildRow}
    />
  );
}
