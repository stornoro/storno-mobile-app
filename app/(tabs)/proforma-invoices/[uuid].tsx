import React, { useState } from 'react';
import { showToast, confirm } from '../../../src/utils/feedback';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import { proformaInvoiceApi } from '../../../src/api/proformaInvoices';
import { deliveryNoteApi } from '../../../src/api/deliveryNotes';
import { ErrorScreen } from '../../../src/components/ui/ErrorScreen';
import { SkeletonCard } from '../../../src/components/ui/Skeleton';
import { ActionButton } from '../../../src/components/ui/ActionButton';
import { KeyValueRow } from '../../../src/components/ui/KeyValueRow';
import { ListRow } from '../../../src/components/ui/ListRow';
import { Section } from '../../../src/components/ui/Section';
import {
  DetailHeader,
  DetailScreen,
  DetailSkeletonFrame,
  LineItemsSection,
  MainActionRow,
  PartySection,
  SECTION_GAP,
  TextBlock,
  type MainAction,
} from '../../../src/components/shared/DetailBlocks';
import { getApiBaseUrl } from '../../../src/utils/constants';
import { useAuthStore } from '../../../src/stores/authStore';
import { useCompanyStore } from '../../../src/stores/companyStore';
import { formatDate, formatDateTime } from '../../../src/utils/date';
import { formatMoney } from '../../../src/utils/money';
import { proformaTone } from '../../../src/utils/detailStatus';
import { ProformaStatus } from '../../../src/types/enums';
import { usePermissions } from '../../../src/hooks/usePermissions';
import { P } from '../../../src/utils/permissions';

export default function ProformaDetailScreen() {
  const { uuid } = useLocalSearchParams<{ uuid: string }>();
  const { t } = useTranslation();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { can } = usePermissions();

  const { data: proforma, isLoading, isRefetching, isError, refetch } = useQuery({
    queryKey: ['proforma-invoice', uuid],
    queryFn: () => proformaInvoiceApi.detail(uuid!).then((r) => r.data),
    enabled: !!uuid,
  });

  const sendMutation = useMutation({
    mutationFn: () => proformaInvoiceApi.send(uuid!).then((r) => r.data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['proforma-invoice', uuid] });
      queryClient.invalidateQueries({ queryKey: ['proforma-invoices'] });
      showToast.success(t('proformaInvoices.sendSuccess'));
    },
    onError: () => showToast.error(t('proformaInvoices.sendError')),
  });

  const acceptMutation = useMutation({
    mutationFn: () => proformaInvoiceApi.accept(uuid!).then((r) => r.data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['proforma-invoice', uuid] });
      queryClient.invalidateQueries({ queryKey: ['proforma-invoices'] });
      showToast.success(t('proformaInvoices.acceptSuccess'));
    },
    onError: () => showToast.error(t('proformaInvoices.acceptError')),
  });

  const rejectMutation = useMutation({
    mutationFn: () => proformaInvoiceApi.reject(uuid!).then((r) => r.data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['proforma-invoice', uuid] });
      queryClient.invalidateQueries({ queryKey: ['proforma-invoices'] });
      showToast.success(t('proformaInvoices.rejectSuccess'));
    },
    onError: () => showToast.error(t('proformaInvoices.rejectError')),
  });

  const cancelMutation = useMutation({
    mutationFn: () => proformaInvoiceApi.cancel(uuid!).then((r) => r.data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['proforma-invoice', uuid] });
      queryClient.invalidateQueries({ queryKey: ['proforma-invoices'] });
      showToast.success(t('proformaInvoices.cancelSuccess'));
    },
    onError: () => showToast.error(t('proformaInvoices.cancelError')),
  });

  const convertMutation = useMutation({
    mutationFn: () => proformaInvoiceApi.convert(uuid!).then((r) => r.data),
    onSuccess: (invoice) => {
      queryClient.invalidateQueries({ queryKey: ['proforma-invoice', uuid] });
      queryClient.invalidateQueries({ queryKey: ['proforma-invoices'] });
      queryClient.invalidateQueries({ queryKey: ['invoices'] });
      showToast.success(t('proformaInvoices.convertSuccess'), `#${invoice.number}`);
      router.push(`/(tabs)/invoices/${invoice.id}`);
    },
    onError: () => showToast.error(t('proformaInvoices.convertError')),
  });

  const deleteMutation = useMutation({
    mutationFn: () => proformaInvoiceApi.delete(uuid!),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['proforma-invoices'] });
      showToast.success(t('proformaInvoices.deleteSuccess'));
      router.back();
    },
    onError: () => showToast.error(t('proformaInvoices.deleteError')),
  });

  const createDeliveryNoteMutation = useMutation({
    mutationFn: () => deliveryNoteApi.createFromProforma(uuid!).then((r) => r.data),
    onSuccess: (deliveryNote) => {
      queryClient.invalidateQueries({ queryKey: ['delivery-notes'] });
      showToast.success(t('proformaInvoices.createDeliveryNoteSuccess'), `#${deliveryNote.number}`);
      router.push(`/(tabs)/delivery-notes/${deliveryNote.id}`);
    },
    onError: () => showToast.error(t('deliveryNotes.createFromProformaError')),
  });

  async function handleDelete() {
    if (await confirm({ title: t('common.delete'), message: t('proformaInvoices.deleteConfirm'), confirmLabel: t('common.delete'), destructive: true })) {
      deleteMutation.mutate();
    }
  }

  async function handleSend() {
    if (await confirm({ title: t('proformaInvoices.send'), confirmLabel: t('common.confirm'), destructive: false })) {
      sendMutation.mutate();
    }
  }

  async function handleAccept() {
    if (await confirm({ title: t('proformaInvoices.accept'), message: t('proformaInvoices.acceptConfirm'), confirmLabel: t('proformaInvoices.accept'), destructive: false })) {
      acceptMutation.mutate();
    }
  }

  async function handleReject() {
    if (await confirm({ title: t('proformaInvoices.reject'), message: t('proformaInvoices.rejectConfirm'), confirmLabel: t('proformaInvoices.reject'), destructive: true })) {
      rejectMutation.mutate();
    }
  }

  async function handleCancel() {
    if (await confirm({
      title: t('proformaInvoices.cancel'),
      message: t('proformaInvoices.cancelConfirm'),
      confirmLabel: t('proformaInvoices.cancelAction'),
      cancelLabel: t('common.dismiss'),
      destructive: true,
    })) {
      cancelMutation.mutate();
    }
  }

  async function handleCreateDeliveryNote() {
    if (await confirm({ title: t('proformaInvoices.createDeliveryNote'), message: t('proformaInvoices.createDeliveryNoteConfirm'), confirmLabel: t('common.confirm'), destructive: false })) {
      createDeliveryNoteMutation.mutate();
    }
  }

  const [downloadingPdf, setDownloadingPdf] = useState(false);

  async function handleDownloadPdf() {
    if (!uuid) return;
    setDownloadingPdf(true);
    try {
      const token = useAuthStore.getState().token;
      const companyId = useCompanyStore.getState().selectedCompanyId;
      const fileUri = `${FileSystem.cacheDirectory}proforma-${proforma?.number ?? uuid}.pdf`;
      const result = await FileSystem.downloadAsync(`${getApiBaseUrl()}/v1/proforma-invoices/${uuid}/pdf`, fileUri, {
        headers: {
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
          ...(companyId ? { 'X-Company': companyId } : {}),
        },
      });

      if (result.status === 202) {
        showToast.info(t('proformaInvoices.downloadPdf'), t('invoices.pdfGenerating'));
        return;
      }
      if (result.status !== 200) {
        showToast.error(t('error.generic'));
        return;
      }

      setDownloadingPdf(false);

      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(result.uri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf' });
      } else {
        showToast.success(t('proformaInvoices.downloadPdf'), t('invoices.pdfSaved'));
      }
    } catch (err) {
      console.warn('[Proforma PDF Download]', err);
      showToast.error(t('error.generic'));
    } finally {
      setDownloadingPdf(false);
    }
  }

  async function handleConvert() {
    if (await confirm({ title: t('proformaInvoices.convert'), message: t('proformaInvoices.convertConfirm'), confirmLabel: t('common.confirm'), destructive: false })) {
      convertMutation.mutate();
    }
  }

  if (isLoading) {
    return (
      <DetailSkeletonFrame>
        <SkeletonCard lines={4} />
        <SkeletonCard lines={2} />
        <SkeletonCard lines={3} />
      </DetailSkeletonFrame>
    );
  }

  if (isError || !proforma) return <ErrorScreen onRetry={refetch} />;

  const status = proforma.status as ProformaStatus;
  const isDraft = status === ProformaStatus.DRAFT;
  const isSent = status === ProformaStatus.SENT;
  const isAccepted = status === ProformaStatus.ACCEPTED;
  const isConverted = status === ProformaStatus.CONVERTED;

  const canSend = isDraft && can(P.INVOICE_SEND);
  const canConvert = isSent || isAccepted;

  // The next step for the state leads; the rest of the forward steps move to the action list.
  const steps: MainAction[] = [];
  if (canSend) steps.push({ title: t('proformaInvoices.send'), icon: 'send-outline', onPress: handleSend, loading: sendMutation.isPending });
  if (isSent) steps.push({ title: t('proformaInvoices.accept'), icon: 'checkmark-circle-outline', onPress: handleAccept, loading: acceptMutation.isPending });
  if (canConvert) {
    steps.push({ title: t('proformaInvoices.convert'), icon: 'swap-horizontal-outline', onPress: handleConvert, loading: convertMutation.isPending });
    steps.push({ title: t('proformaInvoices.createDeliveryNote'), icon: 'cube-outline', onPress: handleCreateDeliveryNote, loading: createDeliveryNoteMutation.isPending });
  }
  const [lead, ...otherSteps] = steps;
  const mainActions: MainAction[] = [
    ...(lead ? [lead] : []),
    { title: t('proformaInvoices.downloadPdf'), shortTitle: 'PDF', icon: 'download-outline', onPress: handleDownloadPdf, loading: downloadingPdf },
  ];

  const canReject = isSent;
  const canCancel = isSent || isAccepted;
  const canDelete = isDraft && can(P.INVOICE_DELETE);

  const client = proforma.client;
  const eyebrow = `${proforma.number} · ${t('detail.issuedOn', { date: formatDate(proforma.issueDate) })}`;

  return (
    <DetailScreen refreshing={isRefetching} onRefresh={refetch}>
      <DetailHeader
        eyebrow={eyebrow}
        title={client?.name || proforma.number}
        amount={proforma.total}
        currency={proforma.currency}
        pills={[{ tone: proformaTone(proforma.status), label: t(`proformaStatus.${proforma.status}`) }]}
        meta={proforma.validUntil ? t('detail.validUntilOn', { date: formatDate(proforma.validUntil) }) : undefined}
      />

      <MainActionRow actions={mainActions} />

      <Section title={t('detail.amounts')}>
        <KeyValueRow label={t('common.subtotal')} value={formatMoney(proforma.subtotal, proforma.currency)} tabular />
        <KeyValueRow label={t('common.vat')} value={formatMoney(proforma.vatTotal, proforma.currency)} tabular />
        {Number(proforma.discount) > 0 && (
          <KeyValueRow label={t('invoices.discount')} value={`-${formatMoney(proforma.discount, proforma.currency)}`} tabular />
        )}
        <KeyValueRow label={t('proformaInvoices.total')} value={formatMoney(proforma.total, proforma.currency)} tabular strong />
      </Section>

      <LineItemsSection
        title={t('proformaInvoices.lines')}
        lines={proforma.lines}
        currency={proforma.currency}
        vatLabel={t('common.vat')}
      />

      {client && (
        <PartySection
          title={t('proformaInvoices.client')}
          name={client.name}
          idText={client.cui || client.cnp}
          address={client.address}
          email={client.email}
        />
      )}

      <Section title={t('common.details')}>
        <KeyValueRow label={t('proformaInvoices.issueDate')} value={formatDate(proforma.issueDate)} tabular />
        {proforma.dueDate ? <KeyValueRow label={t('proformaInvoices.dueDate')} value={formatDate(proforma.dueDate)} tabular /> : null}
        {proforma.validUntil ? <KeyValueRow label={t('proformaInvoices.validUntil')} value={formatDate(proforma.validUntil)} tabular /> : null}
        <KeyValueRow label={t('proformaInvoices.currency')} value={proforma.currency} />
        {proforma.sentAt ? <KeyValueRow label={t('proformaInvoices.sentAt')} value={formatDateTime(proforma.sentAt)} tabular /> : null}
        {proforma.acceptedAt ? <KeyValueRow label={t('proformaInvoices.acceptedAt')} value={formatDateTime(proforma.acceptedAt)} tabular valueColor="success" /> : null}
        {proforma.rejectedAt ? <KeyValueRow label={t('proformaInvoices.rejectedAt')} value={formatDateTime(proforma.rejectedAt)} tabular valueColor="error" /> : null}
        {proforma.cancelledAt ? <KeyValueRow label={t('proformaInvoices.cancelledAt')} value={formatDateTime(proforma.cancelledAt)} tabular /> : null}
        {proforma.expiredAt ? <KeyValueRow label={t('proformaInvoices.expiredAt')} value={formatDateTime(proforma.expiredAt)} tabular valueColor="warning" /> : null}
      </Section>

      {(proforma.notes || proforma.paymentTerms) && (
        <Section title={t('common.notes')}>
          {proforma.paymentTerms ? <TextBlock label={t('proformaInvoices.paymentTerms')} text={proforma.paymentTerms} /> : null}
          {proforma.notes ? <TextBlock label={t('proformaInvoices.notes')} text={proforma.notes} /> : null}
        </Section>
      )}

      {isConverted && proforma.convertedInvoice && (
        <Section title={t('proformaInvoices.convertedInvoice')}>
          <ListRow
            title={`#${proforma.convertedInvoice.number || proforma.convertedInvoice.id}`}
            chevron
            onPress={() => router.push(`/(tabs)/invoices/${proforma.convertedInvoice!.id}`)}
            accessibilityLabel={t('proformaInvoices.convertedInvoice')}
          />
        </Section>
      )}

      {otherSteps.length > 0 && (
        <Section title={t('common.actions')}>
          {otherSteps.map((step) => (
            <ActionButton
              key={step.title}
              icon={step.icon ?? 'ellipse-outline'}
              label={step.title}
              onPress={step.onPress}
              loading={step.loading}
            />
          ))}
        </Section>
      )}

      {(canReject || canCancel || canDelete) && (
        <Section style={SECTION_GAP}>
          {canReject && (
            <ActionButton
              icon="close-circle-outline"
              label={t('proformaInvoices.reject')}
              onPress={handleReject}
              loading={rejectMutation.isPending}
              variant="destructive"
            />
          )}
          {canCancel && (
            <ActionButton
              icon="ban-outline"
              label={t('proformaInvoices.cancel')}
              onPress={handleCancel}
              loading={cancelMutation.isPending}
              variant="destructive"
            />
          )}
          {canDelete && (
            <ActionButton
              icon="trash-outline"
              label={t('common.delete')}
              onPress={handleDelete}
              loading={deleteMutation.isPending}
              variant="destructive"
            />
          )}
        </Section>
      )}
    </DetailScreen>
  );
}
