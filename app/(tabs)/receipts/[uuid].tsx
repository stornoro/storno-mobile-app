import React, { useState, useRef } from 'react';
import { showToast, confirm } from '../../../src/utils/feedback';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { paymentMethodLabel } from '../../../src/utils/documentTone';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import { receiptApi } from '../../../src/api/receipts';
import { PartialRefundSheet } from '../../../src/components/receipts/PartialRefundSheet';
import { ErrorScreen } from '../../../src/components/ui/ErrorScreen';
import { SkeletonCard } from '../../../src/components/ui/Skeleton';
import { ActionButton } from '../../../src/components/ui/ActionButton';
import { Icon } from '../../../src/components/ui/Icon';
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
import { DocumentEmailSheet, type EmailSheetHandle, type EmailSheetPayload } from '../../../src/components/shared/DocumentEmailSheet';
import { formatDate, formatDateTime } from '../../../src/utils/date';
import { formatMoney } from '../../../src/utils/money';
import { getApiBaseUrl } from '../../../src/utils/constants';
import { receiptTone } from '../../../src/utils/detailStatus';
import { useAuthStore } from '../../../src/stores/authStore';
import { useCompanyStore } from '../../../src/stores/companyStore';
import { ReceiptStatus } from '../../../src/types/enums';
import { iconSizes } from '../../../src/theme';
import { useTheme } from '../../../src/hooks/useTheme';
import { usePermissions } from '../../../src/hooks/usePermissions';
import { P } from '../../../src/utils/permissions';

export default function ReceiptDetailScreen() {
  const { colors } = useTheme();
  const { uuid } = useLocalSearchParams<{ uuid: string }>();
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { can } = usePermissions();

  const emailSheetRef = useRef<EmailSheetHandle>(null);
  const [sendingEmail, setSendingEmail] = useState(false);
  const [downloadingPdf, setDownloadingPdf] = useState(false);

  const { data: receipt, isLoading, isRefetching, isError, refetch } = useQuery({
    queryKey: ['receipt', uuid],
    queryFn: () => receiptApi.detail(uuid!).then((r) => r.data),
    enabled: !!uuid,
  });

  const issueMutation = useMutation({
    mutationFn: () => receiptApi.issue(uuid!).then((r) => r.data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['receipt', uuid] });
      queryClient.invalidateQueries({ queryKey: ['receipts'] });
      showToast.success(t('receipts.issueSuccess'));
    },
    onError: () => showToast.error(t('receipts.issueError')),
  });

  const cancelMutation = useMutation({
    mutationFn: () => receiptApi.cancel(uuid!).then((r) => r.data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['receipt', uuid] });
      queryClient.invalidateQueries({ queryKey: ['receipts'] });
      showToast.success(t('receipts.cancelSuccess'));
    },
    onError: () => showToast.error(t('receipts.cancelError')),
  });

  const restoreMutation = useMutation({
    mutationFn: () => receiptApi.restore(uuid!).then((r) => r.data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['receipt', uuid] });
      queryClient.invalidateQueries({ queryKey: ['receipts'] });
      showToast.success(t('receipts.restoreSuccess'));
    },
    onError: () => showToast.error(t('receipts.restoreError')),
  });

  const convertMutation = useMutation({
    mutationFn: () => receiptApi.convert(uuid!).then((r) => r.data),
    onSuccess: (invoice) => {
      queryClient.invalidateQueries({ queryKey: ['receipt', uuid] });
      queryClient.invalidateQueries({ queryKey: ['receipts'] });
      queryClient.invalidateQueries({ queryKey: ['invoices'] });
      showToast.success(t('receipts.convertSuccess'), invoice?.number ? `#${invoice.number}` : undefined);
      if (invoice?.id) {
        router.push(`/(tabs)/invoices/${invoice.id}`);
      }
    },
    onError: () => showToast.error(t('receipts.convertError')),
  });

  const deleteMutation = useMutation({
    mutationFn: () => receiptApi.delete(uuid!),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['receipts'] });
      showToast.success(t('receipts.deleteSuccess'));
      router.back();
    },
    onError: () => showToast.error(t('receipts.deleteError')),
  });

  const [refundSheetOpen, setRefundSheetOpen] = useState(false);

  const refundMutation = useMutation({
    mutationFn: (selections?: Array<{ sourceLineId: string; quantity: string }>) =>
      receiptApi
        .refund(uuid!, selections && selections.length > 0 ? { lineSelections: selections } : undefined)
        .then((r) => r.data),
    onSuccess: (refund) => {
      queryClient.invalidateQueries({ queryKey: ['receipt', uuid] });
      queryClient.invalidateQueries({ queryKey: ['receipts'] });
      showToast.success(t('receipts.refundSuccess'), refund?.number ? `#${refund.number}` : undefined);
      setRefundSheetOpen(false);
      if (refund?.id) {
        router.replace(`/(tabs)/receipts/${refund.id}`);
      }
    },
    onError: (err: any) => {
      const message = err?.response?.data?.error ?? t('receipts.refundError');
      showToast.error(message);
    },
  });

  async function handleDelete() {
    if (await confirm({ title: t('common.delete'), message: t('receipts.deleteConfirm'), confirmLabel: t('common.delete'), destructive: true })) {
      deleteMutation.mutate();
    }
  }

  async function handleIssue() {
    if (await confirm({ title: t('receipts.issue'), confirmLabel: t('common.confirm'), destructive: false })) {
      issueMutation.mutate();
    }
  }

  async function handleCancel() {
    if (await confirm({
      title: t('receipts.cancel'),
      message: t('receipts.cancelConfirm'),
      confirmLabel: t('receipts.cancelAction'),
      cancelLabel: t('common.dismiss'),
      destructive: true,
    })) {
      cancelMutation.mutate();
    }
  }

  async function handleRestore() {
    if (await confirm({ title: t('receipts.restore'), confirmLabel: t('common.confirm'), destructive: false })) {
      restoreMutation.mutate();
    }
  }

  async function handleConvert() {
    if (await confirm({ title: t('receipts.convert'), message: t('receipts.convertConfirmDescription'), confirmLabel: t('common.confirm'), destructive: false })) {
      convertMutation.mutate();
    }
  }

  function handleRefund() {
    setRefundSheetOpen(true);
  }

  async function handleSendEmail() {
    let options: Parameters<EmailSheetHandle['open']>[0];
    try {
      const defaultsRes = await receiptApi.fetchEmailDefaults(uuid!);
      const defaults = defaultsRes.data;
      options = {
        to: defaults.to || undefined,
        subject: defaults.subject || undefined,
        body: defaults.body || undefined,
      };
    } catch {}
    emailSheetRef.current?.open(options);
  }

  async function submitSendEmail(payload: EmailSheetPayload) {
    setSendingEmail(true);
    try {
      await receiptApi.sendEmail(uuid!, {
        to: payload.to,
        subject: payload.subject,
        body: payload.body,
        cc: payload.cc,
        bcc: payload.bcc,
      });
      showToast.success(t('receipts.sendEmail'), t('receipts.emailSent'));
    } catch (err) {
      console.warn('[Receipt Send Email]', err);
      showToast.error(t('receipts.emailError'));
    } finally {
      setSendingEmail(false);
    }
  }

  async function handleDownloadPdf() {
    if (!uuid) return;
    setDownloadingPdf(true);
    try {
      const token = useAuthStore.getState().token;
      const companyId = useCompanyStore.getState().selectedCompanyId;
      const baseUrl = getApiBaseUrl();
      const receiptNumber = receipt?.number ?? uuid;

      const url = `${baseUrl}/v1/receipts/${uuid}/pdf`;
      const fileUri = `${FileSystem.cacheDirectory}bon-${receiptNumber}.pdf`;

      const result = await FileSystem.downloadAsync(url, fileUri, {
        headers: {
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
          ...(companyId ? { 'X-Company': companyId } : {}),
        },
      });

      if (result.status === 202) {
        showToast.info(t('receipts.downloadPdf'), t('invoices.pdfGenerating'));
        return;
      }

      if (result.status !== 200) {
        showToast.error(t('error.generic'));
        return;
      }

      setDownloadingPdf(false);

      const canShare = await Sharing.isAvailableAsync();
      if (canShare) {
        await Sharing.shareAsync(result.uri, {
          mimeType: 'application/pdf',
          UTI: 'com.adobe.pdf',
        });
      } else {
        showToast.success(t('receipts.downloadPdf'), t('invoices.pdfSaved'));
      }
    } catch (err) {
      console.warn('[Receipt PDF Download]', err);
      showToast.error(t('error.generic'));
    } finally {
      setDownloadingPdf(false);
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

  if (isError || !receipt) return <ErrorScreen onRetry={refetch} />;

  const status = receipt.status as ReceiptStatus;
  const isDraft = status === ReceiptStatus.DRAFT;
  const isIssued = status === ReceiptStatus.ISSUED;
  const isInvoiced = status === ReceiptStatus.INVOICED;
  const isCancelled = status === ReceiptStatus.CANCELLED;

  const canEdit = (isDraft || isIssued) && can(P.INVOICE_EDIT);
  const canRefund = isIssued && !receipt.refundOf && can(P.INVOICE_REFUND);
  const canDelete = (isDraft || isCancelled) && can(P.INVOICE_DELETE);

  const mainActions: MainAction[] = [
    ...(isDraft ? [{ title: t('receipts.issue'), icon: 'checkmark-done-outline' as const, onPress: handleIssue, loading: issueMutation.isPending }] : []),
    ...(isCancelled ? [{ title: t('receipts.restore'), icon: 'refresh-outline' as const, onPress: handleRestore, loading: restoreMutation.isPending }] : []),
    { title: t('receipts.downloadPdf'), shortTitle: 'PDF', icon: 'download-outline', onPress: handleDownloadPdf, loading: downloadingPdf },
    ...((isIssued || isInvoiced) ? [{ title: t('receipts.sendEmail'), shortTitle: t('common.emailShort'), icon: 'mail-outline' as const, onPress: handleSendEmail, loading: sendingEmail }] : []),
  ];

  const customerName = receipt.client?.name || receipt.customerName;
  const hasPaymentInfo = !!(receipt.paymentMethod || receipt.cashPayment || receipt.cardPayment || receipt.otherPayment || receipt.cashRegisterName);
  const eyebrow = `${receipt.number} · ${formatDate(receipt.issueDate)}`;

  return (
    <DetailScreen
      refreshing={isRefetching}
      onRefresh={refetch}
      footer={
        <>
          <PartialRefundSheet
            visible={refundSheetOpen}
            receipt={receipt}
            busy={refundMutation.isPending}
            onClose={() => setRefundSheetOpen(false)}
            onConfirm={(selections) => refundMutation.mutate(selections)}
          />
          <DocumentEmailSheet
            ref={emailSheetRef}
            title={t('receipts.sendEmail')}
            onSubmit={submitSendEmail}
            sending={sendingEmail}
          />
        </>
      }
    >
      <DetailHeader
        eyebrow={eyebrow}
        title={customerName || receipt.number}
        amount={receipt.total}
        currency={receipt.currency}
        pills={[{ tone: receiptTone(receipt.status), label: t(`receiptStatus.${receipt.status}`) }]}
        meta={receipt.fiscalNumber || undefined}
      />

      <MainActionRow actions={mainActions} />

      <Section title={t('detail.amounts')}>
        <KeyValueRow label={t('common.subtotal')} value={formatMoney(receipt.subtotal, receipt.currency)} tabular />
        <KeyValueRow label={t('common.vat')} value={formatMoney(receipt.vatTotal, receipt.currency)} tabular />
        {Number(receipt.discount) > 0 && (
          <KeyValueRow label={t('invoices.discount')} value={`-${formatMoney(receipt.discount, receipt.currency)}`} tabular />
        )}
        <KeyValueRow label={t('receipts.total')} value={formatMoney(receipt.total, receipt.currency)} tabular strong />
      </Section>

      <LineItemsSection
        title={t('receipts.lines')}
        lines={receipt.lines}
        currency={receipt.currency}
        vatLabel={t('common.vat')}
      />

      {receipt.client ? (
        <PartySection
          title={t('receipts.client')}
          name={receipt.client.name}
          idText={receipt.client.cui || receipt.client.cnp}
          address={receipt.client.address}
          email={receipt.client.email}
        />
      ) : (receipt.customerName || receipt.customerCif) ? (
        <PartySection
          title={t('receipts.customer')}
          name={receipt.customerName || receipt.customerCif || ''}
          idText={receipt.customerName ? receipt.customerCif : undefined}
        />
      ) : null}

      {hasPaymentInfo && (
        <Section title={t('receipts.paymentInfo')}>
          {receipt.paymentMethod ? <KeyValueRow label={t('receipts.paymentMethod')} value={paymentMethodLabel(t as never, (key) => i18n.exists(key), receipt.paymentMethod)} /> : null}
          {receipt.cashPayment && Number(receipt.cashPayment) > 0 ? (
            <KeyValueRow label={t('receipts.cashPayment')} value={formatMoney(receipt.cashPayment, receipt.currency)} tabular />
          ) : null}
          {receipt.cardPayment && Number(receipt.cardPayment) > 0 ? (
            <KeyValueRow label={t('receipts.cardPayment')} value={formatMoney(receipt.cardPayment, receipt.currency)} tabular />
          ) : null}
          {receipt.otherPayment && Number(receipt.otherPayment) > 0 ? (
            <KeyValueRow label={t('receipts.otherPayment')} value={formatMoney(receipt.otherPayment, receipt.currency)} tabular />
          ) : null}
          {receipt.cashRegisterName ? <KeyValueRow label={t('receipts.cashRegisterName')} value={receipt.cashRegisterName} /> : null}
        </Section>
      )}

      <Section title={t('common.details')}>
        <KeyValueRow label={t('receipts.issueDate')} value={formatDate(receipt.issueDate)} tabular />
        <KeyValueRow label={t('receipts.currency')} value={receipt.currency} />
        {receipt.issuedAt ? <KeyValueRow label={t('receipts.issuedAt')} value={formatDateTime(receipt.issuedAt)} tabular /> : null}
        {receipt.cancelledAt ? <KeyValueRow label={t('receipts.cancelledAt')} value={formatDateTime(receipt.cancelledAt)} tabular /> : null}
      </Section>

      {(receipt.notes || receipt.mentions) && (
        <Section title={t('common.notes')}>
          {receipt.notes ? <TextBlock label={t('receipts.notes')} text={receipt.notes} /> : null}
          {receipt.mentions ? <TextBlock label={t('receipts.mentions')} text={receipt.mentions} /> : null}
        </Section>
      )}

      {isInvoiced && receipt.convertedInvoice && (
        <Section title={t('receipts.convertedInvoice')}>
          <ListRow
            title={`#${receipt.convertedInvoice.number || receipt.convertedInvoice.id}`}
            leading={<Icon name="document-text-outline" size={iconSizes.md} color={colors.primary} />}
            chevron
            onPress={() => router.push(`/(tabs)/invoices/${receipt.convertedInvoice!.id}`)}
            accessibilityLabel={t('receipts.convertedInvoice')}
          />
        </Section>
      )}

      {receipt.refundOf && (
        <Section title={t('receipts.refundOf')}>
          <ListRow
            title={`#${receipt.refundOf.number}`}
            leading={<Icon name="return-up-back-outline" size={iconSizes.md} color={colors.warning} />}
            chevron
            onPress={() => router.replace(`/(tabs)/receipts/${receipt.refundOf!.id}`)}
            accessibilityLabel={t('receipts.refundOf')}
          />
        </Section>
      )}

      {receipt.refundedBy && receipt.refundedBy.length > 0 && (
        <Section title={t('receipts.refundedBy')}>
          {receipt.refundedBy.map((r) => (
            <ListRow
              key={r.id}
              title={`#${r.number}`}
              leading={<Icon name="return-up-forward-outline" size={iconSizes.md} color={colors.warning} />}
              chevron
              onPress={() => router.replace(`/(tabs)/receipts/${r.id}`)}
              accessibilityLabel={`${t('receipts.refundedBy')} #${r.number}`}
            />
          ))}
        </Section>
      )}

      {(canEdit || isIssued || canRefund) && (
        <Section title={t('common.actions')}>
          {canEdit && (
            <ActionButton
              icon="create-outline"
              label={t('common.edit')}
              onPress={() => router.push({ pathname: '/(tabs)/receipts/edit', params: { uuid: uuid! } })}
            />
          )}
          {isIssued && (
            <ActionButton
              icon="swap-horizontal-outline"
              label={t('receipts.convert')}
              onPress={handleConvert}
              loading={convertMutation.isPending}
            />
          )}
          {canRefund && (
            <ActionButton
              icon="return-up-back-outline"
              label={t('receipts.refund')}
              onPress={handleRefund}
              loading={refundMutation.isPending}
            />
          )}
        </Section>
      )}

      {(isIssued || canDelete) && (
        <Section style={SECTION_GAP}>
          {isIssued && (
            <ActionButton
              icon="ban-outline"
              label={t('receipts.cancel')}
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
