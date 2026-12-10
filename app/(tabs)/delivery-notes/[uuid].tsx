import React, { useState, useRef } from 'react';
import { Platform, ActionSheetIOS, Alert } from 'react-native';
import { showToast, confirm } from '../../../src/utils/feedback';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import { deliveryNoteApi } from '../../../src/api/deliveryNotes';
import { ErrorScreen } from '../../../src/components/ui/ErrorScreen';
import { SkeletonCard } from '../../../src/components/ui/Skeleton';
import { ActionButton } from '../../../src/components/ui/ActionButton';
import { Icon } from '../../../src/components/ui/Icon';
import { KeyValueRow } from '../../../src/components/ui/KeyValueRow';
import { ListRow } from '../../../src/components/ui/ListRow';
import { Section } from '../../../src/components/ui/Section';
import type { StatusTone } from '../../../src/components/ui/StatusPill';
import {
  DetailHeader,
  DetailNotice,
  DetailScreen,
  DetailSkeletonFrame,
  LineItemsSection,
  MainActionRow,
  PartySection,
  SECTION_GAP,
  TextBlock,
  type DetailPill,
  type MainAction,
} from '../../../src/components/shared/DetailBlocks';
import { DocumentEmailSheet, type EmailSheetHandle, type EmailSheetPayload } from '../../../src/components/shared/DocumentEmailSheet';
import { formatDate, formatDateTime } from '../../../src/utils/date';
import { formatMoney } from '../../../src/utils/money';
import { getApiBaseUrl } from '../../../src/utils/constants';
import { deliveryNoteTone } from '../../../src/utils/detailStatus';
import { useAuthStore } from '../../../src/stores/authStore';
import { useCompanyStore } from '../../../src/stores/companyStore';
import { DeliveryNoteStatus } from '../../../src/types/enums';
import { iconSizes } from '../../../src/theme';
import { useTheme } from '../../../src/hooks/useTheme';
import { usePermissions } from '../../../src/hooks/usePermissions';
import { P } from '../../../src/utils/permissions';

const ETRANSPORT_TONES: Record<string, StatusTone> = {
  uploaded: 'warning',
  ok: 'success',
  nok: 'error',
  validation_failed: 'error',
  upload_failed: 'error',
  pending_timeout: 'warning',
};

export default function DeliveryNoteDetailScreen() {
  const { colors } = useTheme();
  const { uuid } = useLocalSearchParams<{ uuid: string }>();
  const { t } = useTranslation();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { can } = usePermissions();

  const emailSheetRef = useRef<EmailSheetHandle>(null);
  const [sendingEmail, setSendingEmail] = useState(false);
  const [downloadingPdf, setDownloadingPdf] = useState(false);

  const { data: deliveryNote, isLoading, isRefetching, isError, refetch } = useQuery({
    queryKey: ['delivery-note', uuid],
    queryFn: () => deliveryNoteApi.detail(uuid!).then((r) => r.data),
    enabled: !!uuid,
  });

  const issueMutation = useMutation({
    mutationFn: () => deliveryNoteApi.issue(uuid!).then((r) => r.data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['delivery-note', uuid] });
      queryClient.invalidateQueries({ queryKey: ['delivery-notes'] });
      showToast.success(t('deliveryNotes.issueSuccess'));
    },
    onError: () => showToast.error(t('deliveryNotes.issueError')),
  });

  const cancelMutation = useMutation({
    mutationFn: () => deliveryNoteApi.cancel(uuid!).then((r) => r.data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['delivery-note', uuid] });
      queryClient.invalidateQueries({ queryKey: ['delivery-notes'] });
      showToast.success(t('deliveryNotes.cancelSuccess'));
    },
    onError: () => showToast.error(t('deliveryNotes.cancelError')),
  });

  const restoreMutation = useMutation({
    mutationFn: () => deliveryNoteApi.restore(uuid!).then((r) => r.data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['delivery-note', uuid] });
      queryClient.invalidateQueries({ queryKey: ['delivery-notes'] });
      showToast.success(t('deliveryNotes.restoreSuccess'));
    },
    onError: () => showToast.error(t('deliveryNotes.restoreError')),
  });

  const stornoMutation = useMutation({
    mutationFn: () => deliveryNoteApi.storno(uuid!).then((r) => r.data),
    onSuccess: (stornoNote) => {
      queryClient.invalidateQueries({ queryKey: ['delivery-note', uuid] });
      queryClient.invalidateQueries({ queryKey: ['delivery-notes'] });
      showToast.success(t('deliveryNotes.stornoSuccess'));
      router.push(`/(tabs)/delivery-notes/${stornoNote.id}`);
    },
    onError: () => showToast.error(t('deliveryNotes.stornoError')),
  });

  const convertMutation = useMutation({
    mutationFn: () => deliveryNoteApi.convert(uuid!).then((r) => r.data),
    onSuccess: (invoice) => {
      queryClient.invalidateQueries({ queryKey: ['delivery-note', uuid] });
      queryClient.invalidateQueries({ queryKey: ['delivery-notes'] });
      queryClient.invalidateQueries({ queryKey: ['invoices'] });
      showToast.success(t('deliveryNotes.convertSuccess'), `#${invoice.number}`);
      router.push(`/(tabs)/invoices/${invoice.id}`);
    },
    onError: () => showToast.error(t('deliveryNotes.convertError')),
  });

  const submitETransportMutation = useMutation({
    mutationFn: () => deliveryNoteApi.submitETransport(uuid!).then((r) => r.data),
    onSuccess: (note) => {
      queryClient.invalidateQueries({ queryKey: ['delivery-note', uuid] });
      queryClient.invalidateQueries({ queryKey: ['delivery-notes'] });
      // The API answers 200 with the note; a note that failed its checks was not sent
      if (note?.etransportStatus === 'validation_failed' || note?.etransportStatus === 'upload_failed') {
        const reasons = (note.etransportErrorMessage ?? '').split('\n').filter(Boolean);
        showToast.error(t('deliveryNotes.etransportNotSent'), reasons.slice(0, 2).join('\n') || undefined);
        return;
      }
      showToast.success(t('deliveryNotes.etransportSubmitSuccess'));
    },
    onError: (err: any) => showToast.error(t('deliveryNotes.etransportSubmitError'), err?.response?.data?.error),
  });

  const deleteMutation = useMutation({
    mutationFn: () => deliveryNoteApi.delete(uuid!),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['delivery-notes'] });
      showToast.success(t('deliveryNotes.deleteSuccess'));
      router.back();
    },
    onError: () => showToast.error(t('deliveryNotes.deleteError')),
  });

  async function handleDelete() {
    if (await confirm({ title: t('common.delete'), message: t('deliveryNotes.deleteConfirm'), confirmLabel: t('common.delete'), destructive: true })) {
      deleteMutation.mutate();
    }
  }

  async function handleIssue() {
    if (await confirm({ title: t('deliveryNotes.issue'), confirmLabel: t('common.confirm'), destructive: false })) {
      issueMutation.mutate();
    }
  }

  async function handleRestore() {
    if (await confirm({ title: t('deliveryNotes.restore'), confirmLabel: t('common.confirm'), destructive: false })) {
      restoreMutation.mutate();
    }
  }

  async function handleStorno() {
    if (await confirm({ title: t('deliveryNotes.storno'), confirmLabel: t('common.confirm'), destructive: true })) {
      stornoMutation.mutate();
    }
  }

  async function handleCancel() {
    if (await confirm({
      title: t('deliveryNotes.cancel'),
      message: t('deliveryNotes.cancelConfirm'),
      confirmLabel: t('deliveryNotes.cancelAction'),
      cancelLabel: t('common.dismiss'),
      destructive: true,
    })) {
      cancelMutation.mutate();
    }
  }

  async function handleConvert() {
    if (await confirm({ title: t('deliveryNotes.convert'), message: t('deliveryNotes.convertConfirmDescription'), confirmLabel: t('common.confirm'), destructive: false })) {
      convertMutation.mutate();
    }
  }

  async function handleSendEmail() {
    let options: Parameters<EmailSheetHandle['open']>[0];
    try {
      const defaultsRes = await deliveryNoteApi.fetchEmailDefaults(uuid!);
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
      await deliveryNoteApi.sendEmail(uuid!, {
        to: payload.to,
        subject: payload.subject,
        body: payload.body,
        cc: payload.cc,
        bcc: payload.bcc,
      });
      showToast.success(t('deliveryNotes.sendEmail'), t('deliveryNotes.emailSent'));
    } catch (err) {
      console.warn('[DeliveryNote Send Email]', err);
      showToast.error(t('deliveryNotes.emailError'));
    } finally {
      setSendingEmail(false);
    }
  }

  function handlePdfAction() {
    const options = [
      t('deliveryNotes.downloadPdf'),
      t('deliveryNotes.downloadWithoutVat'),
      t('deliveryNotes.downloadWithoutPrices'),
      t('common.cancel'),
    ];
    const cancelButtonIndex = 3;

    if (Platform.OS === 'ios') {
      ActionSheetIOS.showActionSheetWithOptions(
        { options, cancelButtonIndex },
        (buttonIndex) => {
          if (buttonIndex === 0) handleDownloadPdf();
          else if (buttonIndex === 1) handleDownloadPdf({ hideVat: true });
          else if (buttonIndex === 2) handleDownloadPdf({ hidePrices: true });
        },
      );
    } else {
      Alert.alert(t('deliveryNotes.downloadPdf'), undefined, [
        { text: t('deliveryNotes.downloadPdf'), onPress: () => handleDownloadPdf() },
        { text: t('deliveryNotes.downloadWithoutVat'), onPress: () => handleDownloadPdf({ hideVat: true }) },
        { text: t('deliveryNotes.downloadWithoutPrices'), onPress: () => handleDownloadPdf({ hidePrices: true }) },
        { text: t('common.cancel'), style: 'cancel' },
      ]);
    }
  }

  async function handleDownloadPdf(options?: { hideVat?: boolean; hidePrices?: boolean }) {
    if (!uuid) return;
    setDownloadingPdf(true);
    try {
      const token = useAuthStore.getState().token;
      const companyId = useCompanyStore.getState().selectedCompanyId;
      const baseUrl = getApiBaseUrl();
      const noteNumber = deliveryNote?.number ?? uuid;

      let url = `${baseUrl}/v1/delivery-notes/${uuid}/pdf`;
      const params: string[] = [];
      if (options?.hideVat) params.push('hideVat=1');
      if (options?.hidePrices) params.push('hidePrices=1');
      if (params.length > 0) url += `?${params.join('&')}`;

      const fileUri = `${FileSystem.cacheDirectory}aviz-${noteNumber}.pdf`;

      const result = await FileSystem.downloadAsync(url, fileUri, {
        headers: {
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
          ...(companyId ? { 'X-Company': companyId } : {}),
        },
      });

      if (result.status === 202) {
        showToast.info(t('deliveryNotes.downloadPdf'), t('invoices.pdfGenerating'));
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
        showToast.success(t('deliveryNotes.downloadPdf'), t('invoices.pdfSaved'));
      }
    } catch (err) {
      console.warn('[DeliveryNote PDF Download]', err);
      showToast.error(t('error.generic'));
    } finally {
      setDownloadingPdf(false);
    }
  }

  async function handleSubmitETransport() {
    if (await confirm({ title: t('deliveryNotes.etransportSubmit'), confirmLabel: t('common.confirm'), destructive: false })) {
      submitETransportMutation.mutate();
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

  if (isError || !deliveryNote) return <ErrorScreen onRetry={refetch} />;

  const status = deliveryNote.status as DeliveryNoteStatus;
  const isDraft = status === DeliveryNoteStatus.DRAFT;
  const isIssued = status === DeliveryNoteStatus.ISSUED;
  const isConverted = status === DeliveryNoteStatus.CONVERTED;
  const isCancelled = status === DeliveryNoteStatus.CANCELLED;

  const etransportStatus = deliveryNote.etransportStatus;
  const isETransportSent = etransportStatus === 'uploaded' || etransportStatus === 'ok';
  const canSubmitETransport = isIssued && !isETransportSent && (!etransportStatus || ['validation_failed', 'upload_failed', 'nok', 'pending_timeout'].includes(etransportStatus));
  const canRetryETransport = isIssued && !!etransportStatus && ['validation_failed', 'upload_failed', 'nok', 'pending_timeout'].includes(etransportStatus);

  const canEdit = (isDraft || isIssued) && can(P.INVOICE_EDIT);
  const canDelete = (isDraft || isCancelled) && can(P.INVOICE_DELETE);
  const canReverse = isIssued && !isETransportSent;

  // The next step for the state leads the row; PDF and email follow.
  const lead: MainAction | undefined = isDraft
    ? { title: t('deliveryNotes.issue'), icon: 'checkmark-done-outline', onPress: handleIssue, loading: issueMutation.isPending }
    : canRetryETransport
      ? { title: t('deliveryNotes.etransportRetry'), icon: 'refresh-outline', onPress: handleSubmitETransport, loading: submitETransportMutation.isPending }
      : canSubmitETransport
        ? { title: t('deliveryNotes.etransportSubmit'), icon: 'send-outline', onPress: handleSubmitETransport, loading: submitETransportMutation.isPending }
        : isCancelled
          ? { title: t('deliveryNotes.restore'), icon: 'refresh-outline', onPress: handleRestore, loading: restoreMutation.isPending }
          : undefined;
  const mainActions: MainAction[] = [
    ...(lead ? [lead] : []),
    { title: t('deliveryNotes.downloadPdf'), shortTitle: 'PDF', icon: 'download-outline', onPress: handlePdfAction, loading: downloadingPdf },
    ...((isIssued || isConverted) ? [{ title: t('deliveryNotes.sendEmail'), shortTitle: t('common.emailShort'), icon: 'mail-outline' as const, onPress: handleSendEmail, loading: sendingEmail }] : []),
  ];

  const pills: DetailPill[] = [{ tone: deliveryNoteTone(deliveryNote.status), label: t(`deliveryNoteStatus.${deliveryNote.status}`) }];
  if (etransportStatus) {
    pills.push({
      tone: ETRANSPORT_TONES[etransportStatus] ?? 'neutral',
      label: `e-T: ${t(`deliveryNotes.etransportStatusLabels.${etransportStatus}`, { defaultValue: etransportStatus })}`,
    });
  }
  if (deliveryNote.etransportUit) pills.push({ tone: 'success', label: `UIT: ${deliveryNote.etransportUit}` });

  const hasDelegate = !!(deliveryNote.deputyName || deliveryNote.deputyIdentityCard || deliveryNote.deputyAuto);
  const hasETransportDetails = !!(deliveryNote.etransportVehicleNumber || deliveryNote.etransportStartCounty || deliveryNote.etransportUit);
  const client = deliveryNote.client;
  const eyebrow = `${deliveryNote.number} · ${formatDate(deliveryNote.issueDate)}`;

  const otherActions = canEdit || isIssued;

  return (
    <DetailScreen
      refreshing={isRefetching}
      onRefresh={refetch}
      footer={
        <DocumentEmailSheet
          ref={emailSheetRef}
          title={t('deliveryNotes.sendEmail')}
          onSubmit={submitSendEmail}
          sending={sendingEmail}
        />
      }
    >
      <DetailHeader
        eyebrow={eyebrow}
        title={client?.name || deliveryNote.number}
        amount={deliveryNote.total}
        currency={deliveryNote.currency}
        pills={pills}
      />

      <MainActionRow actions={mainActions} />

      {/* e-Transport error banner */}
      {deliveryNote.etransportErrorMessage ? (
        <DetailNotice
          tone="error"
          icon="alert-circle"
          text={`${t('deliveryNotes.etransportStatus')}: ${deliveryNote.etransportErrorMessage}`}
        />
      ) : null}

      <Section title={t('detail.amounts')}>
        <KeyValueRow label={t('common.subtotal')} value={formatMoney(deliveryNote.subtotal, deliveryNote.currency)} tabular />
        <KeyValueRow label={t('common.vat')} value={formatMoney(deliveryNote.vatTotal, deliveryNote.currency)} tabular />
        {Number(deliveryNote.discount) > 0 && (
          <KeyValueRow label={t('invoices.discount')} value={`-${formatMoney(deliveryNote.discount, deliveryNote.currency)}`} tabular />
        )}
        <KeyValueRow label={t('deliveryNotes.total')} value={formatMoney(deliveryNote.total, deliveryNote.currency)} tabular strong />
      </Section>

      <LineItemsSection
        title={t('deliveryNotes.lines')}
        lines={deliveryNote.lines}
        currency={deliveryNote.currency}
        vatLabel={t('common.vat')}
      />

      {client && (
        <PartySection
          title={t('deliveryNotes.client')}
          name={client.name}
          idText={client.cui || client.cnp}
          address={client.address}
          email={client.email}
        />
      )}

      <Section title={t('common.details')}>
        <KeyValueRow label={t('deliveryNotes.issueDate')} value={formatDate(deliveryNote.issueDate)} tabular />
        {deliveryNote.dueDate ? <KeyValueRow label={t('deliveryNotes.dueDate')} value={formatDate(deliveryNote.dueDate)} tabular /> : null}
        <KeyValueRow label={t('deliveryNotes.currency')} value={deliveryNote.currency} />
        {deliveryNote.issuedAt ? <KeyValueRow label={t('deliveryNotes.issuedAt')} value={formatDateTime(deliveryNote.issuedAt)} tabular /> : null}
        {deliveryNote.cancelledAt ? <KeyValueRow label={t('deliveryNotes.cancelledAt')} value={formatDateTime(deliveryNote.cancelledAt)} tabular /> : null}
      </Section>

      {hasDelegate && (
        <Section title={t('deliveryNotes.delegateInfo')}>
          {deliveryNote.deputyName ? <KeyValueRow label={t('deliveryNotes.deputyName')} value={deliveryNote.deputyName} /> : null}
          {deliveryNote.deputyIdentityCard ? <KeyValueRow label={t('deliveryNotes.deputyIdentityCard')} value={deliveryNote.deputyIdentityCard} /> : null}
          {deliveryNote.deputyAuto ? <KeyValueRow label={t('deliveryNotes.deputyAuto')} value={deliveryNote.deputyAuto} /> : null}
          {deliveryNote.issuerName ? <KeyValueRow label={t('deliveryNotes.issuerName')} value={deliveryNote.issuerName} /> : null}
          {deliveryNote.issuerId ? <KeyValueRow label={t('deliveryNotes.issuerId')} value={deliveryNote.issuerId} /> : null}
          {deliveryNote.salesAgent ? <KeyValueRow label={t('deliveryNotes.salesAgent')} value={deliveryNote.salesAgent} /> : null}
        </Section>
      )}

      {hasETransportDetails && (
        <Section title={t('deliveryNotes.etransport')}>
          {deliveryNote.etransportVehicleNumber ? (
            <KeyValueRow label={t('deliveryNotes.vehicleNumber')} value={deliveryNote.etransportVehicleNumber} />
          ) : null}
          {deliveryNote.etransportTrailer1 ? <KeyValueRow label={t('deliveryNotes.trailer1')} value={deliveryNote.etransportTrailer1} /> : null}
          {deliveryNote.etransportTrailer2 ? <KeyValueRow label={t('deliveryNotes.trailer2')} value={deliveryNote.etransportTrailer2} /> : null}
          {deliveryNote.etransportTransporterName ? (
            <KeyValueRow label={t('deliveryNotes.transporterName')} value={deliveryNote.etransportTransporterName} />
          ) : null}
          {deliveryNote.etransportTransporterCode ? (
            <KeyValueRow label={t('deliveryNotes.transporterCode')} value={deliveryNote.etransportTransporterCode} />
          ) : null}
          {deliveryNote.etransportTransportDate ? (
            <KeyValueRow label={t('deliveryNotes.transportDate')} value={formatDate(deliveryNote.etransportTransportDate)} tabular />
          ) : null}
          {deliveryNote.etransportStartLocality ? (
            <KeyValueRow
              label={t('deliveryNotes.routeStart')}
              value={`${deliveryNote.etransportStartLocality}${deliveryNote.etransportStartStreet ? ', ' + deliveryNote.etransportStartStreet : ''}`}
            />
          ) : null}
          {deliveryNote.etransportEndLocality ? (
            <KeyValueRow
              label={t('deliveryNotes.routeEnd')}
              value={`${deliveryNote.etransportEndLocality}${deliveryNote.etransportEndStreet ? ', ' + deliveryNote.etransportEndStreet : ''}`}
            />
          ) : null}
        </Section>
      )}

      {(deliveryNote.notes || deliveryNote.mentions || deliveryNote.deliveryLocation) && (
        <Section title={t('common.notes')}>
          {deliveryNote.deliveryLocation ? <TextBlock label={t('deliveryNotes.deliveryLocation')} text={deliveryNote.deliveryLocation} /> : null}
          {deliveryNote.notes ? <TextBlock label={t('deliveryNotes.notes')} text={deliveryNote.notes} /> : null}
          {deliveryNote.mentions ? <TextBlock label={t('deliveryNotes.mentions')} text={deliveryNote.mentions} /> : null}
        </Section>
      )}

      {isConverted && deliveryNote.convertedInvoice && (
        <Section title={t('deliveryNotes.convertedInvoice')}>
          <ListRow
            title={`#${deliveryNote.convertedInvoice.number || deliveryNote.convertedInvoice.id}`}
            leading={<Icon name="document-text-outline" size={iconSizes.md} color={colors.primary} />}
            chevron
            onPress={() => router.push(`/(tabs)/invoices/${deliveryNote.convertedInvoice!.id}`)}
            accessibilityLabel={t('deliveryNotes.convertedInvoice')}
          />
        </Section>
      )}

      {otherActions && (
        <Section title={t('common.actions')}>
          {canEdit && (
            <ActionButton
              icon="create-outline"
              label={t('common.edit')}
              onPress={() => router.push({ pathname: '/(tabs)/delivery-notes/edit', params: { uuid: uuid! } })}
            />
          )}
          {isIssued && (
            <ActionButton
              icon="swap-horizontal-outline"
              label={t('deliveryNotes.convert')}
              onPress={handleConvert}
              loading={convertMutation.isPending}
            />
          )}
        </Section>
      )}

      {(canReverse || canDelete) && (
        <Section style={SECTION_GAP}>
          {canReverse && (
            <ActionButton
              icon="alert-circle-outline"
              label={t('deliveryNotes.storno')}
              onPress={handleStorno}
              loading={stornoMutation.isPending}
              variant="destructive"
            />
          )}
          {canReverse && (
            <ActionButton
              icon="ban-outline"
              label={t('deliveryNotes.cancel')}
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
