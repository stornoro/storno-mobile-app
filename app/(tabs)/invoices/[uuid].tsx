import { telemetry } from '../../../src/utils/telemetry';
import { INVOICE_EVENTS, EFACTURA_EVENTS } from '../../../src/constants/telemetryEvents';
import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import {
  View,
  ActivityIndicator,
  Animated,
  Pressable,
  StyleSheet,
  type NativeSyntheticEvent,
  type NativeScrollEvent,
} from 'react-native';
import { showToast, confirm } from '../../../src/utils/feedback';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import { invoiceApi } from '../../../src/api/invoices';
import { emailTemplateApi } from '../../../src/api/emailTemplates';
import { invoiceDefaultsApi } from '../../../src/api/invoiceDefaults';
import { ActionButton } from '../../../src/components/ui/ActionButton';
import { ErrorScreen } from '../../../src/components/ui/ErrorScreen';
import { SkeletonCard } from '../../../src/components/ui/Skeleton';
import { Button } from '../../../src/components/ui/Button';
import { Icon } from '../../../src/components/ui/Icon';
import { IconButton } from '../../../src/components/ui/IconButton';
import { KeyValueRow } from '../../../src/components/ui/KeyValueRow';
import { ListRow } from '../../../src/components/ui/ListRow';
import { Section } from '../../../src/components/ui/Section';
import { ThemedText } from '../../../src/components/ui/ThemedText';
import {
  DetailHeader,
  DetailNotice,
  DetailScreen,
  DetailSkeletonFrame,
  LineItemsSection,
  MainActionRow,
  SECTION_GAP,
  type DetailPill,
  type MainAction,
} from '../../../src/components/shared/DetailBlocks';
import { DocumentEmailSheet, type EmailSheetHandle, type EmailSheetPayload } from '../../../src/components/shared/DocumentEmailSheet';
import { RecordPaymentSheet, type PaymentSheetPayload, type RecordPaymentSheetHandle } from '../../../src/components/invoices/RecordPaymentSheet';
import { formatDate, formatDateTime } from '../../../src/utils/date';
import { formatMoney } from '../../../src/utils/money';
import { getApiBaseUrl } from '../../../src/utils/constants';
import { invoiceTone, toneColor, toneTextColor } from '../../../src/utils/detailStatus';
import { useAuthStore } from '../../../src/stores/authStore';
import { useCompanyStore } from '../../../src/stores/companyStore';
import { RelatedCard } from '../../../src/components/shared/RelatedCard';
import { InvoiceDirection, DocumentType } from '../../../src/types/enums';
import { spacing, iconSizes } from '../../../src/theme';
import { useTheme } from '../../../src/hooks/useTheme';
import { usePermissions } from '../../../src/hooks/usePermissions';
import { useModules, MODULE_KEYS } from '../../../src/hooks/useModules';
import { P } from '../../../src/utils/permissions';
import type { InvoiceEvent, Payment, ValidationResponse, EmailLog, EmailEvent } from '../../../src/types';

export default function InvoiceDetailScreen() {
  const { colors } = useTheme();
  const { uuid } = useLocalSearchParams<{ uuid: string }>();
  const { t } = useTranslation();
  const { can } = usePermissions();
  // The chitanță buttons follow the receipts module.
  const receiptsOn = useModules().isModuleEnabled(MODULE_KEYS.RECEIPTS);
  const router = useRouter();
  const queryClient = useQueryClient();

  const { data: invoice, isLoading, isRefetching, isError, refetch } = useQuery({
    queryKey: ['invoice', uuid],
    queryFn: () => invoiceApi.detail(uuid!).then((r) => r.data),
    enabled: !!uuid,
  });

  const { data: events } = useQuery({
    queryKey: ['invoice-events', uuid],
    queryFn: () => invoiceApi.events(uuid!).then((r) => r.data),
    enabled: !!uuid,
  });

  const { data: payments, refetch: refetchPayments } = useQuery({
    queryKey: ['invoice-payments', uuid],
    queryFn: () => invoiceApi.listPayments(uuid!).then((r) => r.data),
    enabled: !!uuid,
  });

  const { data: emailLogs } = useQuery({
    queryKey: ['invoice-emails', uuid],
    queryFn: () => invoiceApi.fetchEmailLogs(uuid!).then((r) => r.data),
    enabled: !!uuid,
  });

  const [expandedEmailIds, setExpandedEmailIds] = useState<Set<string>>(new Set());

  function toggleEmailExpanded(id: string) {
    setExpandedEmailIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  // Auto-validate drafts on load
  const autoValidated = useRef(false);
  // The route reuses this screen for another invoice (deep link, related document), so
  // a validation result from the previous one must not stay on screen.
  useEffect(() => {
    autoValidated.current = false;
    setValidationResult(null);
  }, [uuid]);
  useEffect(() => {
    if (invoice?.status === 'draft' && !autoValidated.current) {
      autoValidated.current = true;
      autoValidate();
    }
  }, [invoice?.status, invoice?.id]);

  // ── Overscroll to next invoice ──────────────────────────────────
  const OVERSCROLL_THRESHOLD = 80;
  const overscrollAnim = useRef(new Animated.Value(0)).current;
  const overscrollAmount = useRef(0);

  const nextInvoice = useMemo(() => {
    if (!uuid) return null;
    const companyId = useCompanyStore.getState().selectedCompanyId;
    if (!companyId) return null;
    try {
      const queries = queryClient.getQueriesData<{ pages?: { data?: { id: string; number: string }[] }[] }>({
        queryKey: ['invoices', companyId],
      });
      for (const [, data] of queries) {
        if (!data?.pages) continue;
        const list = data.pages.flatMap((p) => p.data ?? []);
        const idx = list.findIndex((inv) => inv.id === uuid);
        if (idx >= 0 && idx < list.length - 1) {
          return list[idx + 1];
        }
      }
    } catch {}
    return null;
  }, [uuid, queryClient]);

  const handleScroll = useCallback((e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const { contentOffset, layoutMeasurement, contentSize } = e.nativeEvent;
    const overscroll = contentOffset.y + layoutMeasurement.height - contentSize.height;
    overscrollAmount.current = overscroll;
    if (nextInvoice && overscroll > 0) {
      const progress = Math.min(overscroll / OVERSCROLL_THRESHOLD, 1);
      overscrollAnim.setValue(progress);
    } else {
      overscrollAnim.setValue(0);
    }
  }, [nextInvoice, overscrollAnim]);

  const handleScrollEndDrag = useCallback(() => {
    if (nextInvoice && overscrollAmount.current >= OVERSCROLL_THRESHOLD) {
      router.replace(`/(tabs)/invoices/${nextInvoice.id}`);
    }
    overscrollAnim.setValue(0);
  }, [nextInvoice, router, overscrollAnim]);

  const { data: invoiceDefaults } = useQuery({
    queryKey: ['invoiceDefaults'],
    queryFn: () => invoiceDefaultsApi.get().then((r) => r.data),
  });

  const FALLBACK_PAYMENT_METHODS: { key: string; label: string }[] = [
    { key: 'bank_transfer', label: t('invoices.paymentMethods.bank_transfer') },
    { key: 'cash', label: t('invoices.paymentMethods.cash') },
    { key: 'card', label: t('invoices.paymentMethods.card') },
    { key: 'cheque', label: t('invoices.paymentMethods.cheque') },
    { key: 'other', label: t('invoices.paymentMethods.other') },
  ];

  const paymentMethods = invoiceDefaults?.paymentMethods
    ? invoiceDefaults.paymentMethods.map((pm) => ({ key: pm.value, label: pm.label }))
    : FALLBACK_PAYMENT_METHODS;

  const emailSheetRef = useRef<EmailSheetHandle>(null);
  const paymentSheetRef = useRef<RecordPaymentSheetHandle>(null);

  const recordPaymentMutation = useMutation({
    mutationFn: (payload: { amount: string; paymentMethod: string; reference?: string }) =>
      invoiceApi.recordPayment(uuid!, payload),
    onSuccess: () => {
      telemetry.track(INVOICE_EVENTS.PAYMENT_RECORDED);
      paymentSheetRef.current?.close();
      queryClient.invalidateQueries({ queryKey: ['invoice', uuid] });
      queryClient.invalidateQueries({ queryKey: ['invoice-payments', uuid] });
      queryClient.invalidateQueries({ queryKey: ['invoices'] });
      showToast.success(t('invoices.paymentRecorded'));
    },
    onError: () => showToast.error(t('error.generic')),
  });

  const issueReceiptMutation = useMutation({
    mutationFn: (paymentId: string) => invoiceApi.issuePaymentReceipt(uuid!, paymentId),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['invoice-payments', uuid] });
      queryClient.invalidateQueries({ queryKey: ['invoice-events', uuid] });
      showToast.success(t('invoices.receipt.issued', { number: res.data.receiptNumber ?? '' }));
    },
    onError: (err: any) => {
      showToast.error(err?.response?.data?.error ?? t('error.generic'));
    },
  });

  async function handleShareReceipt(payment: Payment) {
    if (!uuid) return;
    try {
      const token = useAuthStore.getState().token;
      const companyId = useCompanyStore.getState().selectedCompanyId;
      const fileUri = `${FileSystem.cacheDirectory}chitanta-${payment.receiptNumber}.pdf`;
      const result = await FileSystem.downloadAsync(
        `${getApiBaseUrl()}/v1/invoices/${uuid}/payments/${payment.id}/receipt/pdf`,
        fileUri,
        { headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(companyId ? { 'X-Company': companyId } : {}) } },
      );
      if (result.status !== 200) {
        showToast.error(t('error.generic'));
        return;
      }
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(result.uri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf' });
      } else {
        showToast.success(t('invoices.receipt.downloadPdf'), t('invoices.pdfSaved'));
      }
    } catch (err) {
      console.warn('[Receipt PDF]', err);
      showToast.error(t('error.generic'));
    }
  }

  const deletePaymentMutation = useMutation({
    mutationFn: (paymentId: string) => invoiceApi.deletePayment(uuid!, paymentId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['invoice', uuid] });
      queryClient.invalidateQueries({ queryKey: ['invoice-payments', uuid] });
      queryClient.invalidateQueries({ queryKey: ['invoices'] });
      showToast.success(t('invoices.paymentDeleted'));
    },
    onError: () => showToast.error(t('error.generic')),
  });

  const markUnpaidMutation = useMutation({
    mutationFn: () => invoiceApi.markUnpaid(uuid!),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['invoice', uuid] });
      queryClient.invalidateQueries({ queryKey: ['invoice-payments', uuid] });
      queryClient.invalidateQueries({ queryKey: ['invoices'] });
    },
    onError: () => showToast.error(t('error.generic')),
  });

  async function handleMarkUnpaid() {
    if (await confirm({ title: t('invoices.markUnpaid'), message: t('invoices.markUnpaidConfirm'), confirmLabel: t('invoices.markUnpaid'), destructive: true })) {
      markUnpaidMutation.mutate();
    }
  }

  const syncClientMutation = useMutation({
    mutationFn: () => invoiceApi.syncClient(uuid!),
    onSuccess: () => {
      showToast.success(t('invoices.syncClientDataSuccess'));
      queryClient.invalidateQueries({ queryKey: ['invoice', uuid] });
      queryClient.invalidateQueries({ queryKey: ['invoices'] });
    },
    onError: () => showToast.error(t('invoices.syncClientDataError')),
  });

  const company = useCompanyStore((s) => s.companies.find((c) => c.id === s.selectedCompanyId));
  const overdueRemindersMutation = useMutation({
    mutationFn: (enabled: boolean) => invoiceApi.setOverdueReminders(uuid!, enabled),
    onSuccess: (_res, enabled) => {
      queryClient.invalidateQueries({ queryKey: ['invoice', uuid] });
      queryClient.invalidateQueries({ queryKey: ['invoices'] });
      showToast.success(t(enabled ? 'invoices.overdueReminders.enabledDone' : 'invoices.overdueReminders.disabledDone'));
    },
    onError: (err: any) => showToast.error(err?.response?.data?.error ?? t('error.generic')),
  });

  function openPaymentModal() {
    paymentSheetRef.current?.open(invoice?.balance ?? '');
  }

  function submitPayment(payload: PaymentSheetPayload) {
    recordPaymentMutation.mutate(payload);
  }

  async function handleDeletePayment(paymentId: string) {
    if (await confirm({ title: t('common.delete'), message: t('invoices.paymentDeleteConfirm'), confirmLabel: t('common.delete'), destructive: true })) {
      deletePaymentMutation.mutate(paymentId);
    }
  }

  const deleteMutation = useMutation({
    mutationFn: () => invoiceApi.delete(uuid!),
    onSuccess: () => {
      telemetry.track(INVOICE_EVENTS.DELETED);
      queryClient.invalidateQueries({ queryKey: ['invoices'] });
      showToast.success(t('invoices.deleteSuccess'));
      router.back();
    },
    onError: () => {
      showToast.error(t('error.generic'));
    },
  });

  async function handleDelete() {
    if (await confirm({ title: t('common.delete'), message: t('invoices.deleteConfirm'), confirmLabel: t('common.delete'), destructive: true })) {
      deleteMutation.mutate();
    }
  }

  const [validationResult, setValidationResult] = useState<ValidationResponse | null>(null);
  const [validating, setValidating] = useState(false);
  const [issuing, setIssuing] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  async function autoValidate(): Promise<ValidationResponse | null> {
    setValidating(true);
    try {
      const { data: result } = await invoiceApi.validate(uuid!, 'full');
      setValidationResult(result);
      return result;
    } catch {
      return null;
    } finally {
      setValidating(false);
    }
  }

  async function handleIssue() {
    const companies = useCompanyStore.getState().companies;
    const companyId = useCompanyStore.getState().selectedCompanyId;
    const company = companies.find(c => c.id === companyId);
    let description = t('invoices.issueConfirmDescription');
    if (company?.efacturaDelayHours) {
      description += `\n\n${t('invoices.autoSubmitAfter', { delay: company.efacturaDelayHours + 'h' })}`;
    }
    if (await confirm({ title: t('invoices.issueConfirmTitle'), message: description, confirmLabel: t('invoices.issue'), destructive: false })) {
      doIssue();
    }
  }

  async function doIssue() {
    setIssuing(true);
    // Auto-validate first
    const validation = await autoValidate();
    if (!validation?.valid) {
      setIssuing(false);
      showToast.error(t('invoices.validationFailed'), t('invoices.fixErrorsBeforeSubmit'));
      return;
    }
    try {
      const { data: result } = await invoiceApi.issue(uuid!);
      queryClient.invalidateQueries({ queryKey: ['invoice', uuid] });
      queryClient.invalidateQueries({ queryKey: ['invoice-events', uuid] });
      queryClient.invalidateQueries({ queryKey: ['invoices'] });
      const message = result.scheduledSendAt
        ? t('invoices.scheduledSendAt', { date: formatDateTime(result.scheduledSendAt) })
        : undefined;
      telemetry.track(INVOICE_EVENTS.ISSUED);
      showToast.success(t('invoices.issueSuccess'), message);
    } catch {
      showToast.error(t('invoices.issueError'));
    } finally {
      setIssuing(false);
    }
  }

  async function handleSubmitToAnaf() {
    if (await confirm({ title: t('invoices.submitConfirmTitle'), message: t('invoices.submitConfirmDescription'), confirmLabel: t('invoices.submitToAnaf'), destructive: true })) {
      doSubmitToAnaf();
    }
  }

  async function doSubmitToAnaf() {
    setSubmitting(true);
    // Auto-validate before submitting to ANAF
    const validation = await autoValidate();
    if (!validation?.valid) {
      setSubmitting(false);
      showToast.error(t('invoices.validationFailed'), t('invoices.fixErrorsBeforeSubmit'));
      return;
    }
    try {
      const { data: result } = await invoiceApi.submit(uuid!);
      queryClient.invalidateQueries({ queryKey: ['invoice', uuid] });
      queryClient.invalidateQueries({ queryKey: ['invoice-events', uuid] });
      queryClient.invalidateQueries({ queryKey: ['invoices'] });
      telemetry.track(EFACTURA_EVENTS.SUBMITTED);
      showToast.success(t('invoices.submitSuccess'), result.message);
    } catch (err: any) {
      const errorMsg = err?.response?.data?.error || t('invoices.submitError');
      showToast.error(t('invoices.submitError'), errorMsg);
    } finally {
      setSubmitting(false);
    }
  }

  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [downloadingAttachment, setDownloadingAttachment] = useState<string | null>(null);
  const [sendingEmail, setSendingEmail] = useState(false);

  async function handleDownloadPdf() {
    if (!uuid) return;
    setDownloadingPdf(true);
    try {
      const token = useAuthStore.getState().token;
      const companyId = useCompanyStore.getState().selectedCompanyId;
      const baseUrl = getApiBaseUrl();
      const invoiceNumber = invoice?.number ?? uuid;
      const fileUri = `${FileSystem.cacheDirectory}invoice-${invoiceNumber}.pdf`;

      const result = await FileSystem.downloadAsync(
        `${baseUrl}/v1/invoices/${uuid}/pdf`,
        fileUri,
        {
          headers: {
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
            ...(companyId ? { 'X-Company': companyId } : {}),
          },
        },
      );

      if (result.status === 202) {
        showToast.info(t('invoices.downloadPdf'), t('invoices.pdfGenerating'));
        return;
      }

      if (result.status !== 200) {
        showToast.error(t('error.generic'));
        return;
      }

      // Stop loading before opening share sheet (shareAsync blocks until dismissed)
      setDownloadingPdf(false);

      const canShare = await Sharing.isAvailableAsync();
      if (canShare) {
        telemetry.track(INVOICE_EVENTS.EXPORTED_PDF);
        await Sharing.shareAsync(result.uri, {
          mimeType: 'application/pdf',
          UTI: 'com.adobe.pdf',
        });
      } else {
        showToast.success(t('invoices.downloadPdf'), t('invoices.pdfSaved'));
      }
    } catch (err) {
      console.warn('[PDF Download]', err);
      showToast.error(t('error.generic'));
    } finally {
      setDownloadingPdf(false);
    }
  }

  async function handleDownloadAttachment(attachmentId: string, filename: string, mimeType: string | null) {
    if (!uuid) return;
    setDownloadingAttachment(attachmentId);
    try {
      const token = useAuthStore.getState().token;
      const companyId = useCompanyStore.getState().selectedCompanyId;
      const baseUrl = getApiBaseUrl();
      const fileUri = `${FileSystem.cacheDirectory}${filename}`;

      const result = await FileSystem.downloadAsync(
        `${baseUrl}/v1/invoices/${uuid}/attachments/${attachmentId}`,
        fileUri,
        {
          headers: {
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
            ...(companyId ? { 'X-Company': companyId } : {}),
          },
        },
      );

      if (result.status !== 200) {
        showToast.error(t('error.generic'));
        return;
      }

      setDownloadingAttachment(null);

      const canShare = await Sharing.isAvailableAsync();
      if (canShare) {
        await Sharing.shareAsync(result.uri, {
          mimeType: mimeType ?? 'application/octet-stream',
        });
      } else {
        showToast.success(t('invoices.attachments'), t('invoices.fileSaved'));
      }
    } catch (err) {
      console.warn('[Attachment Download]', err);
      showToast.error(t('error.generic'));
    } finally {
      setDownloadingAttachment(null);
    }
  }

  async function handleSendEmail() {
    let options: Parameters<EmailSheetHandle['open']>[0];
    // Fetch defaults and templates in parallel
    try {
      const [defaultsRes, templatesRes] = await Promise.all([
        invoiceApi.fetchEmailDefaults(uuid!),
        emailTemplateApi.list(),
      ]);
      const defaults = defaultsRes.data;
      options = {
        to: defaults.to || undefined,
        subject: defaults.subject || undefined,
        body: defaults.body || undefined,
        templateId: defaults.templateId || null,
        templates: templatesRes.data.data,
        variables: templatesRes.data.availableVariables,
      };
    } catch {}
    emailSheetRef.current?.open(options);
  }

  async function submitSendEmail(payload: EmailSheetPayload) {
    setSendingEmail(true);
    try {
      await invoiceApi.sendEmail(uuid!, payload);
      telemetry.track(INVOICE_EVENTS.SENT_EMAIL);
      showToast.success(t('invoices.sendEmail'), t('invoices.emailSent'));
    } catch (err) {
      console.warn('[Send Email]', err);
      showToast.error(t('invoices.emailError'));
    } finally {
      setSendingEmail(false);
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

  if (isError || !invoice) return <ErrorScreen onRetry={refetch} />;

  const isIncoming = invoice.direction === InvoiceDirection.INCOMING;
  const counterparty = isIncoming ? invoice.senderName : invoice.receiverName;
  const counterpartyCif = isIncoming ? invoice.senderCif : invoice.receiverCif;
  const isCreditNote = invoice.documentType === DocumentType.CREDIT_NOTE;
  const hasAnafInfo = invoice.anafUploadId || invoice.anafDownloadId || invoice.anafStatus;
  const isOverdue = !!invoice.dueDate
    && !invoice.paidAt
    && !isIncoming
    && invoice.status !== 'draft'
    && invoice.status !== 'cancelled'
    && invoice.status !== 'paid'
    && new Date(invoice.dueDate) < new Date();
  const notSentOrRejected = invoice.status !== 'sent_to_provider' && (!invoice.anafUploadId || invoice.status === 'rejected');
  const canEdit = !isIncoming && invoice.status !== 'cancelled' && notSentOrRejected && can(P.INVOICE_EDIT);
  const canSubmitToAnaf = !isIncoming
    && (!invoice.client?.country || invoice.client.country === 'RO')
    && invoice.status !== 'draft'
    && invoice.status !== 'cancelled'
    && notSentOrRejected
    && can(P.EFACTURA_SUBMIT);
  const canStorno = ['issued', 'sent_to_provider', 'validated', 'synced'].includes(invoice.status)
    && invoice.direction === 'outgoing'
    && !invoice.cancelledAt
    && !invoice.parentDocumentId
    && !invoice.refundInvoices?.length;
  // The banner already offers the same reversal once the invoice reached SPV.
  const showSentBanner = !!invoice.anafUploadId
    && invoice.direction === 'outgoing'
    && invoice.status !== 'rejected'
    && !invoice.cancelledAt
    && !invoice.parentDocumentId
    && !invoice.refundInvoices?.length;
  const canStornoRow = canStorno && !showSentBanner;
  const canMarkUnpaid = invoice.status !== 'draft' && invoice.status !== 'cancelled' && !!invoice.paidAt && can(P.PAYMENT_DELETE);
  const canDelete = (invoice.status === 'draft' || invoice.status === 'cancelled') && can(P.INVOICE_DELETE);
  const hasPartialPayment = parseFloat(invoice.amountPaid) > 0 && !invoice.paidAt;
  const canIssue = invoice.status === 'draft' && !invoice.isDuplicate && can(P.INVOICE_ISSUE);
  const canRecordPayment = invoice.status !== 'draft' && invoice.status !== 'cancelled' && !invoice.paidAt && can(P.PAYMENT_CREATE);
  const canEmail = invoice.status !== 'draft' && invoice.status !== 'cancelled' && can(P.INVOICE_SEND);
  const canToggleReminders = !isIncoming && invoice.status !== 'draft' && invoice.status !== 'cancelled' && !invoice.paidAt && !!company?.overdueRemindersEnabled && can(P.INVOICE_EDIT);

  // The most useful next step for the state leads the button row; the rest move to the action list.
  const nextSteps: MainAction[] = [];
  if (canIssue) nextSteps.push({ title: t('invoices.issue'), icon: 'checkmark-done-outline', onPress: handleIssue, loading: issuing });
  if (canRecordPayment) nextSteps.push({ title: t('invoices.recordPayment'), shortTitle: t('invoices.recordPaymentShort'), icon: 'wallet-outline', onPress: openPaymentModal });
  if (canSubmitToAnaf) nextSteps.push({ title: t('invoices.submitToAnaf'), icon: 'send-outline', onPress: handleSubmitToAnaf, loading: submitting });
  const [lead, ...otherSteps] = nextSteps;
  const mainActions: MainAction[] = [
    ...(lead ? [lead] : []),
    { title: t('invoices.downloadPdf'), shortTitle: 'PDF', icon: 'download-outline', onPress: handleDownloadPdf, loading: downloadingPdf },
    ...(canEmail ? [{ title: t('invoices.sendEmail'), shortTitle: t('common.emailShort'), icon: 'mail-outline' as const, onPress: handleSendEmail, loading: sendingEmail }] : []),
  ];

  const pills: DetailPill[] = [];
  if (isOverdue) pills.push({ tone: 'error', label: t('documentStatus.overdue') });
  pills.push({ tone: invoiceTone(invoice.status), label: t(`documentStatus.${invoice.status}`) });
  if (invoice.paidAt && invoice.status !== 'paid') pills.push({ tone: 'success', label: t('documentStatus.paid') });
  if (!invoice.paidAt && hasPartialPayment && invoice.status !== 'partially_paid') {
    pills.push({ tone: 'warning', label: t('documentStatus.partially_paid') });
  }

  const eyebrow = [
    isCreditNote ? t('documentType.credit_note') : null,
    invoice.number,
  ].filter(Boolean).join(' ') + ` · ${t('detail.issuedOn', { date: formatDate(invoice.issueDate) })}`;

  const showReminderInfo = !isIncoming && invoice.status !== 'draft' && invoice.status !== 'cancelled' && invoice.lastOverdueReminderDays != null;
  const hasExtraDetails = showReminderInfo
    || (!!invoice.exchangeRate && parseFloat(invoice.exchangeRate) !== 1)
    || !!invoice.deliveryLocation
    || !!invoice.projectReference;

  const hasActionRows = otherSteps.length > 0 || canEdit || canToggleReminders;
  const hasDestructiveRows = canStornoRow || canMarkUnpaid || canDelete;

  return (
    <DetailScreen
      refreshing={isRefetching}
      onRefresh={refetch}
      onScroll={handleScroll}
      onScrollEndDrag={handleScrollEndDrag}
      footer={
        <>
          <DocumentEmailSheet
            ref={emailSheetRef}
            title={t('invoices.sendEmail')}
            onSubmit={submitSendEmail}
            sending={sendingEmail}
          />
          <RecordPaymentSheet
            ref={paymentSheetRef}
            methods={paymentMethods}
            currency={invoice.currency}
            busy={recordPaymentMutation.isPending}
            onSubmit={submitPayment}
          />
        </>
      }
    >
      <DetailHeader
        eyebrow={eyebrow}
        title={counterparty || invoice.number}
        amount={invoice.total}
        currency={invoice.currency}
        pills={pills}
        meta={invoice.dueDate ? t('detail.dueOn', { date: formatDate(invoice.dueDate) }) : undefined}
        metaColor={isOverdue ? 'error' : 'secondary'}
      />

      <MainActionRow actions={mainActions} />

      {/* Non-editable banner: only for invoices sent to ANAF, not already refunded */}
      {showSentBanner && (
        <DetailNotice
          tone="warning"
          icon="information-circle"
          text={t('invoices.notEditableBanner')}
          actions={[{
            label: t('invoices.createRefund'),
            icon: 'document-text-outline',
            onPress: () => router.push({ pathname: '/(tabs)/invoices/new', params: { refundOf: invoice.id } }),
          }]}
        />
      )}

      {/* Refund relationship banner: this is a refund invoice */}
      {invoice.parentDocumentId && (
        <DetailNotice
          tone="warning"
          icon="document-text-outline"
          text={t('invoices.refundOfBanner', { number: invoice.parentDocumentNumber })}
          actions={[{
            label: t('invoices.refundOfLink'),
            icon: 'open-outline',
            onPress: () => router.push({ pathname: '/(tabs)/invoices/[uuid]', params: { uuid: invoice.parentDocumentId } }),
          }]}
        />
      )}

      {/* Refunded banner: this invoice was refunded */}
      {!!invoice.refundInvoices?.length && (
        <DetailNotice
          tone="warning"
          icon="close-circle-outline"
          text={t('invoices.refundedBanner')}
          actions={(invoice.refundInvoices ?? []).map((refundInv) => ({
            label: `${t('invoices.refundedLink')} ${refundInv.number}`,
            icon: 'open-outline' as const,
            onPress: () => router.push({ pathname: '/(tabs)/invoices/[uuid]', params: { uuid: refundInv.id } }),
          }))}
        />
      )}

      {/* Scheduled ANAF send info */}
      {invoice.scheduledSendAt && !invoice.anafUploadId && (
        <DetailNotice
          tone="info"
          icon="time-outline"
          text={t('invoices.scheduledSendAt', { date: formatDateTime(invoice.scheduledSendAt) })}
        />
      )}

      {/* Validation loading */}
      {validating && !validationResult && (
        <Section style={SECTION_GAP}>
          <View style={styles.inlineRow}>
            <ActivityIndicator size="small" color={colors.primary} />
            <ThemedText variant="bodyMedium">{t('invoices.validating')}</ThemedText>
          </View>
        </Section>
      )}

      {/* Validation result */}
      {validationResult && (
        <>
          <DetailNotice
            tone={validationResult.valid ? 'success' : 'error'}
            icon={validationResult.valid ? 'checkmark-circle' : 'close-circle'}
            text={validationResult.valid ? t('invoices.validationPassed') : t('invoices.validationFailed')}
          />
          {(validationResult.errors.length > 0 || validationResult.warnings.length > 0 || !validationResult.schematronAvailable) && (
            <Section
              style={styles.sectionTight}
              footer={!validationResult.schematronAvailable ? t('invoices.schematronUnavailable') : undefined}
            >
              {[
                ...validationResult.errors.map((err, i) => (
                  <View key={`e${i}`} style={styles.messageRow}>
                    <Icon name="close" size={iconSizes.sm} color={colors.error} style={styles.messageIcon} />
                    <View style={styles.flexMin}>
                      <ThemedText variant="bodyMedium">{err.message}</ThemedText>
                      <ThemedText variant="footnote">
                        {err.source}{err.ruleId ? ` [${err.ruleId}]` : ''}{err.location ? ` (${err.location})` : ''}
                      </ThemedText>
                    </View>
                  </View>
                )),
                ...validationResult.warnings.map((warn, i) => (
                  <View key={`w${i}`} style={styles.messageRow}>
                    <Icon name="warning" size={iconSizes.sm} color={colors.warning} style={styles.messageIcon} />
                    <ThemedText variant="bodyMedium" style={styles.flexMin}>{warn}</ThemedText>
                  </View>
                )),
              ]}
            </Section>
          )}
        </>
      )}

      {/* Amounts and payment state */}
      <Section title={t('detail.amounts')}>
        <KeyValueRow label={t('invoices.subtotal')} value={formatMoney(invoice.subtotal, invoice.currency)} tabular />
        <KeyValueRow label={t('invoices.vatTotal')} value={formatMoney(invoice.vatTotal, invoice.currency)} tabular />
        {parseFloat(invoice.discount) > 0 && (
          <KeyValueRow label={t('invoices.discount')} value={`-${formatMoney(invoice.discount, invoice.currency)}`} tabular />
        )}
        <KeyValueRow label={t('invoices.total')} value={formatMoney(invoice.total, invoice.currency)} tabular strong />
        {invoice.paidAt ? (
          <KeyValueRow label={t('documentStatus.paid')} value={formatDate(invoice.paidAt)} valueColor="success" />
        ) : parseFloat(invoice.amountPaid) > 0 ? (
          <KeyValueRow label={t('invoices.amountPaid')} value={formatMoney(invoice.amountPaid, invoice.currency)} tabular />
        ) : null}
        {!invoice.paidAt && parseFloat(invoice.amountPaid) > 0 ? (
          <KeyValueRow
            label={t('invoices.balance')}
            value={formatMoney(invoice.balance, invoice.currency)}
            tabular
            strong
            valueColor={isOverdue ? 'error' : 'warning'}
          />
        ) : null}
        {!invoice.paidAt && parseFloat(invoice.amountPaid) > 0 ? (
          <View style={styles.progressRow}>
            <View style={[styles.progressTrack, { backgroundColor: colors.separator }]}>
              <View
                style={[
                  styles.progressFill,
                  {
                    backgroundColor: colors.warning,
                    width: `${Math.min(100, (parseFloat(invoice.amountPaid) / parseFloat(invoice.total)) * 100)}%`,
                  },
                ]}
              />
            </View>
          </View>
        ) : null}
      </Section>

      {hasExtraDetails && (
        <Section title={t('common.details')}>
          {invoice.exchangeRate && parseFloat(invoice.exchangeRate) !== 1 ? (
            <KeyValueRow label={t('invoices.exchangeRate')} value={invoice.exchangeRate} tabular />
          ) : null}
          {invoice.deliveryLocation ? (
            <KeyValueRow label={t('invoices.deliveryLocation')} value={invoice.deliveryLocation} />
          ) : null}
          {invoice.projectReference ? (
            <KeyValueRow label={t('invoices.projectReference')} value={invoice.projectReference} />
          ) : null}
          {showReminderInfo ? (
            <View style={styles.textRow}>
              <ThemedText variant="footnote">
                {t('invoices.overdueReminders.last', { days: invoice.lastOverdueReminderDays, date: formatDate(invoice.lastOverdueReminderAt) })}
              </ThemedText>
            </View>
          ) : null}
        </Section>
      )}

      {/* Lines */}
      <LineItemsSection
        title={t('invoices.lines')}
        lines={invoice.lines}
        currency={invoice.currency}
        vatLabel={t('common.vat')}
      />

      {/* Counterparty */}
      <CounterpartySection
        label={isIncoming ? t('invoices.sender') : t('invoices.receiver')}
        name={counterparty}
        cif={counterpartyCif}
        client={!isIncoming ? invoice.client : null}
        supplier={isIncoming ? invoice.supplier : null}
      />

      {/* ANAF info */}
      {hasAnafInfo && (
        <Section title={t('invoices.anafInfo')}>
          {invoice.anafUploadId ? <KeyValueRow label={t('invoices.uploadId')} value={invoice.anafUploadId} /> : null}
          {invoice.anafDownloadId ? <KeyValueRow label={t('invoices.downloadId')} value={invoice.anafDownloadId} /> : null}
          {invoice.anafStatus ? (
            <KeyValueRow
              label="ANAF Status"
              value={invoice.anafStatus}
              valueColor={invoice.anafStatus === 'ok' ? 'success' : 'warning'}
            />
          ) : null}
        </Section>
      )}

      {/* Attachments */}
      {invoice.attachments.length > 0 && (
        <Section title={t('invoices.attachments')}>
          {invoice.attachments.map((att) => (
            <ListRow
              key={att.id}
              title={att.filename}
              subtitle={att.size ? formatFileSize(att.size) : undefined}
              leading={<Icon name={getFileIcon(att.mimeType)} size={iconSizes.md} color={colors.primary} />}
              trailing={
                downloadingAttachment === att.id ? (
                  <ActivityIndicator size="small" color={colors.primary} />
                ) : (
                  <Icon name="download-outline" size={iconSizes.md} color={colors.textTertiary} />
                )
              }
              disabled={downloadingAttachment === att.id}
              onPress={() => handleDownloadAttachment(att.id, att.filename, att.mimeType)}
              accessibilityLabel={att.filename}
            />
          ))}
        </Section>
      )}

      {/* Payment history */}
      {payments && payments.length > 0 && (
        <Section title={t('invoices.payments')}>
          {payments.map((p) => (
            <PaymentItem
              key={p.id}
              payment={p}
              currency={invoice.currency}
              onDelete={() => handleDeletePayment(p.id)}
              onIssueReceipt={receiptsOn && invoice.direction === 'outgoing' && p.paymentMethod === 'cash' && !p.receiptNumber ? () => issueReceiptMutation.mutate(p.id) : undefined}
              onShareReceipt={receiptsOn && p.receiptNumber ? () => handleShareReceipt(p) : undefined}
              canDelete={can(P.PAYMENT_DELETE)}
            />
          ))}
        </Section>
      )}

      {/* Notes */}
      {invoice.notes ? (
        <Section title={t('common.notes')}>
          <View style={styles.textRow}>
            <ThemedText variant="bodyLarge">{invoice.notes}</ThemedText>
          </View>
        </Section>
      ) : null}

      {/* Email audit */}
      {emailLogs && emailLogs.length > 0 && (
        <Section title={t('invoices.emails')}>
          {emailLogs.map((log) => (
            <EmailLogItem
              key={log.id}
              log={log}
              expanded={expandedEmailIds.has(log.id)}
              onToggle={() => toggleEmailExpanded(log.id)}
            />
          ))}
        </Section>
      )}

      {/* Events timeline */}
      {events && events.length > 0 && (
        <Section title={t('invoices.events')}>
          <View style={styles.timeline}>
            {events.map((event, index) => (
              <EventItem key={event.id} event={event} isLast={index === events.length - 1} />
            ))}
          </View>
        </Section>
      )}

      <RelatedCard type="invoice" id={invoice.id} exclude={['clients', 'suppliers']} />

      {/* Remaining actions */}
      {hasActionRows && (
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
          {canEdit && (
            <ActionButton
              icon="create-outline"
              label={t('invoices.edit')}
              onPress={() => router.push({ pathname: '/(tabs)/invoices/edit', params: { uuid: invoice.id } })}
            />
          )}
          {canEdit && !!invoice.client && (
            <ActionButton
              icon="refresh-outline"
              label={t('invoices.syncClientData')}
              onPress={() => syncClientMutation.mutate()}
              loading={syncClientMutation.isPending}
            />
          )}
          {canToggleReminders && (
            <ActionButton
              icon={invoice.overdueRemindersDisabled ? 'notifications-outline' : 'notifications-off-outline'}
              label={t(invoice.overdueRemindersDisabled ? 'invoices.overdueReminders.turnOn' : 'invoices.overdueReminders.turnOff')}
              onPress={() => overdueRemindersMutation.mutate(!!invoice.overdueRemindersDisabled)}
              loading={overdueRemindersMutation.isPending}
            />
          )}
        </Section>
      )}

      {hasDestructiveRows && (
        <Section style={SECTION_GAP}>
          {canStornoRow && (
            <ActionButton
              icon="document-text-outline"
              label={t('invoices.createRefund')}
              onPress={() => router.push({ pathname: '/(tabs)/invoices/new', params: { refundOf: invoice.id } })}
              variant="destructive"
            />
          )}
          {canMarkUnpaid && (
            <ActionButton
              icon="close-circle-outline"
              label={t('invoices.markUnpaid')}
              onPress={handleMarkUnpaid}
              loading={markUnpaidMutation.isPending}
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

      {/* Overscroll next invoice indicator */}
      {nextInvoice && (
        <Animated.View style={[styles.nextInvoiceHint, { opacity: overscrollAnim }]}>
          <Icon name="chevron-down" size={iconSizes.sm} color={colors.textTertiary} />
          <ThemedText variant="footnote" color="tertiary">
            {t('invoices.nextInvoice', { number: nextInvoice.number })}
          </ThemedText>
        </Animated.View>
      )}
    </DetailScreen>
  );
}

// ── Timeline ────────────────────────────────────────────────────

function TimelineEntry({ dotColor, isLast, small, children }: { dotColor: string; isLast: boolean; small?: boolean; children: React.ReactNode }) {
  const { colors } = useTheme();
  return (
    <View style={styles.timelineItem}>
      <View style={styles.timelineRail}>
        <View style={[styles.timelineDot, small && styles.timelineDotSmall, { backgroundColor: dotColor }]} />
        {!isLast && <View style={[styles.timelineLine, { backgroundColor: colors.separator }]} />}
      </View>
      <View style={styles.timelineContent}>{children}</View>
    </View>
  );
}

// ── Email audit components ──────────────────────────────────────

const EMAIL_STATUS_TONE: Record<string, 'info' | 'success' | 'warning' | 'error'> = {
  queued: 'info',
  sent: 'info',
  delivered: 'success',
  bounced: 'warning',
  failed: 'error',
};

const EMAIL_EVENT_TONE: Record<string, 'info' | 'success' | 'warning' | 'error'> = {
  send: 'info',
  delivery: 'success',
  bounce: 'warning',
  complaint: 'error',
  reject: 'error',
  open: 'info',
  click: 'info',
};

const EMAIL_EVENT_ICONS: Record<string, keyof typeof Ionicons.glyphMap> = {
  send: 'send-outline',
  delivery: 'checkmark-circle-outline',
  bounce: 'alert-circle-outline',
  complaint: 'flag-outline',
  reject: 'close-circle-outline',
  open: 'eye-outline',
  click: 'hand-left-outline',
};

const EMAIL_STATUS_LABELS: Record<string, string> = {
  queued: 'emailStatusQueued',
  sent: 'emailStatusSent',
  delivered: 'emailStatusDelivered',
  bounced: 'emailStatusBounced',
  failed: 'emailStatusFailed',
};

const EMAIL_EVENT_LABELS: Record<string, string> = {
  send: 'emailEventSend',
  delivery: 'emailEventDelivery',
  bounce: 'emailEventBounce',
  complaint: 'emailEventComplaint',
  reject: 'emailEventReject',
  open: 'emailEventOpen',
  click: 'emailEventClick',
};

function emailEventRelativeTime(sentAt: string, eventTimestamp: string): string {
  const sent = new Date(sentAt).getTime();
  const event = new Date(eventTimestamp).getTime();
  const diffMs = event - sent;

  if (diffMs < 1000) return formatDateTime(eventTimestamp);

  const diffMin = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMs / 3600000);
  const diffDays = Math.floor(diffMs / 86400000);

  let relative = '';
  if (diffDays > 0) {
    const remainHours = Math.floor((diffMs % 86400000) / 3600000);
    relative = `+${diffDays}z${remainHours > 0 ? ` ${remainHours}h` : ''}`;
  } else if (diffHours > 0) {
    const remainMin = Math.floor((diffMs % 3600000) / 60000);
    relative = `+${diffHours}h${remainMin > 0 ? ` ${remainMin}min` : ''}`;
  } else {
    relative = `+${diffMin}min`;
  }

  return `${formatDateTime(eventTimestamp)} (${relative})`;
}

function EmailEventItem({ event, sentAt, isLast }: { event: EmailEvent; sentAt: string; isLast: boolean }) {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const tone = EMAIL_EVENT_TONE[event.eventType];
  const eventColor = tone ? toneColor(colors, tone) : colors.textTertiary;
  const iconName = EMAIL_EVENT_ICONS[event.eventType] ?? 'ellipse-outline';
  const labelKey = EMAIL_EVENT_LABELS[event.eventType] ?? event.eventType;

  return (
    <TimelineEntry dotColor={eventColor} isLast={isLast} small>
      <View style={styles.inlineTight}>
        <Icon name={iconName} size={iconSizes.sm} color={eventColor} />
        <ThemedText variant="bodyMedium">{t(`invoices.${labelKey}`)}</ThemedText>
      </View>
      <ThemedText variant="footnote">{emailEventRelativeTime(sentAt, event.timestamp)}</ThemedText>
      {event.eventDetail && <ThemedText variant="footnote">{event.eventDetail}</ThemedText>}
      {event.bounceType && (
        <ThemedText variant="footnote" color="error">
          {event.bounceType}{event.bounceSubType ? ` / ${event.bounceSubType}` : ''}
        </ThemedText>
      )}
      {event.linkClicked && (
        <ThemedText variant="footnote" numberOfLines={1}>{event.linkClicked}</ThemedText>
      )}
    </TimelineEntry>
  );
}

function EmailLogItem({ log, expanded, onToggle }: { log: EmailLog; expanded: boolean; onToggle: () => void }) {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const tone = EMAIL_STATUS_TONE[log.status];
  const statusLabelKey = EMAIL_STATUS_LABELS[log.status] ?? log.status;

  return (
    <View>
      <Pressable
        onPress={onToggle}
        accessibilityRole="button"
        accessibilityState={{ expanded }}
        style={({ pressed }) => [styles.emailHead, pressed && { backgroundColor: colors.surfaceVariant }]}
      >
        <Icon name="mail-outline" size={iconSizes.md} color={colors.textTertiary} />
        <View style={styles.flexMin}>
          <ThemedText variant="rowTitle" numberOfLines={1}>{log.toEmail}</ThemedText>
          <ThemedText variant="footnote" numberOfLines={1}>{log.subject}</ThemedText>
        </View>
        <View style={styles.emailRight}>
          <ThemedText variant="footnote" color={tone ? toneTextColor(tone) : 'secondary'}>
            {t(`invoices.${statusLabelKey}`)}
          </ThemedText>
          <ThemedText variant="footnote" tabular numberOfLines={1}>{formatDateTime(log.sentAt)}</ThemedText>
        </View>
        <Icon name={expanded ? 'chevron-up' : 'chevron-down'} size={iconSizes.sm} color={colors.textTertiary} />
      </Pressable>

      {expanded && (
        <View style={[styles.emailBody, { backgroundColor: colors.groupedBackground }]}>
          {(log.fromEmail || (log.ccEmails && log.ccEmails.length > 0) || (log.bccEmails && log.bccEmails.length > 0)) && (
            <View style={styles.emailMeta}>
              {log.fromEmail && (
                <ThemedText variant="footnote">
                  {t('invoices.emailAuditFrom')}: {log.fromName ? `${log.fromName} <${log.fromEmail}>` : log.fromEmail}
                </ThemedText>
              )}
              {log.ccEmails && log.ccEmails.length > 0 && (
                <ThemedText variant="footnote">CC: {log.ccEmails.join(', ')}</ThemedText>
              )}
              {log.bccEmails && log.bccEmails.length > 0 && (
                <ThemedText variant="footnote">BCC: {log.bccEmails.join(', ')}</ThemedText>
              )}
            </View>
          )}

          {log.events && log.events.length > 0 ? (
            log.events.map((event, idx) => (
              <EmailEventItem
                key={event.id}
                event={event}
                sentAt={log.sentAt}
                isLast={idx === log.events.length - 1}
              />
            ))
          ) : (
            <ThemedText variant="footnote" color="tertiary">{t('invoices.emailAuditNoEvents')}</ThemedText>
          )}
        </View>
      )}
    </View>
  );
}

function getEventTitle(event: InvoiceEvent, t: (key: string, opts?: any) => string): string {
  const meta = event.metadata as Record<string, any> | null;
  if (meta?.action === 'created') return t('invoices.eventCreated');
  if (meta?.action === 'created_from_recurring') return t('invoices.createdFromRecurring');
  if (meta?.action === 'submitted') return t('invoices.eventSubmitted');
  if (meta?.action === 'cancelled') return t('invoices.eventCancelled');
  if (meta?.action === 'submitted_to_anaf') return t('invoices.eventSentToAnaf');
  if (meta?.action === 'synced_from_anaf') return t('invoices.eventSyncedFromAnaf');
  if (meta?.action === 'anaf_validated') return t('invoices.eventAnafValidated');
  if (meta?.action === 'anaf_rejected') return t('invoices.eventAnafRejected');
  if (meta?.action === 'payment_recorded') return t('invoices.eventPaymentRecorded');
  if (meta?.action === 'payment_deleted') return t('invoices.eventPaymentDeleted');
  if (meta?.action === 'all_payments_deleted') return t('invoices.eventAllPaymentsDeleted');
  if (meta?.action === 'refunded') return t('invoices.eventRefunded');
  if (meta?.action === 'storno_created') return t('invoices.eventStornoCreated');
  if (meta?.action === 'refund_issued') return t('invoices.eventRefundIssued');
  if (meta?.action === 'restored') return t('invoices.eventRestored');
  if (event.previousStatus) {
    return `${t(`documentStatus.${event.previousStatus}`)} → ${t(`documentStatus.${event.newStatus}`)}`;
  }
  return t(`documentStatus.${event.newStatus}`);
}

function getEventDetail(event: InvoiceEvent, t: (key: string, opts?: any) => string): string | null {
  const meta = event.metadata as Record<string, any> | null;
  if (!meta) return null;
  if (meta.action === 'cancelled' && meta.reason) return meta.reason;
  if (meta.action === 'anaf_rejected' && meta.error) return meta.error;
  if (meta.action === 'submitted' && meta.scheduledSendAt) {
    return t('invoices.scheduledSendAt', { date: formatDateTime(meta.scheduledSendAt) });
  }
  if (meta.action === 'issued' && meta.scheduledSendAt) {
    return t('invoices.autoSubmitScheduled');
  }
  if (meta.action === 'created_from_recurring' && meta.recurringInvoiceReference) {
    return meta.recurringInvoiceReference;
  }
  if (meta.action === 'payment_recorded' && meta.amount) {
    const method = meta.paymentMethod === 'bank_transfer' ? 'Transfer bancar' : meta.paymentMethod === 'cash' ? 'Numerar' : (meta.paymentMethod ?? '');
    return `${meta.amount} ${method ? '— ' + method : ''}`.trim();
  }
  return null;
}

function CounterpartySection({ label, name, cif, client, supplier }: {
  label: string;
  name: string | null;
  cif: string | null;
  client: any | null;
  supplier: any | null;
}) {
  const router = useRouter();

  const navigable = !!(client?.id || supplier?.id);

  const handlePress = () => {
    if (client?.id) {
      router.push({ pathname: '/(tabs)/invoices/client-detail', params: { uuid: client.id } });
    } else if (supplier?.id) {
      router.push({ pathname: '/(tabs)/invoices/supplier-detail', params: { uuid: supplier.id } });
    }
  };

  const digits = cif ? String(cif).replace(/\D+/g, '') : '';
  const idLabel = /^\d{13}$/.test(digits) && !digits.startsWith('9') ? 'CNP' : 'CIF';

  return (
    <Section title={label}>
      <ListRow
        title={name ?? '-'}
        subtitle={cif ? `${idLabel}: ${cif}` : undefined}
        chevron={navigable}
        onPress={navigable ? handlePress : undefined}
        accessibilityLabel={name ?? label}
      />
    </Section>
  );
}

function EventItem({ event, isLast }: { event: InvoiceEvent; isLast: boolean }) {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const statusKey = event.newStatus ?? event.previousStatus;
  const dotColor = statusKey ? toneColor(colors, invoiceTone(statusKey)) : colors.primary;
  const title = getEventTitle(event, t);
  const detail = getEventDetail(event, t);

  return (
    <TimelineEntry dotColor={dotColor} isLast={isLast}>
      <ThemedText variant="bodyMedium">{title}</ThemedText>
      {detail && <ThemedText variant="footnote">{detail}</ThemedText>}
      <ThemedText variant="footnote">
        {[event.createdBy, formatDateTime(event.createdAt)].filter(Boolean).join(' · ')}
      </ThemedText>
    </TimelineEntry>
  );
}

function PaymentItem({ payment, currency, onDelete, canDelete, onIssueReceipt, onShareReceipt }: { payment: Payment; currency: string; onDelete: () => void; canDelete?: boolean; onIssueReceipt?: () => void; onShareReceipt?: () => void }) {
  const { t } = useTranslation();
  const method = t(`invoices.paymentMethods.${payment.paymentMethod}`, { defaultValue: payment.paymentMethod });
  const sub = [formatDate(payment.paymentDate), payment.reference ? `#${payment.reference}` : null, method].filter(Boolean).join(' · ');
  return (
    <View style={styles.paymentRow}>
      <View style={styles.flexMin}>
        <ThemedText variant="rowTitle" tabular>{formatMoney(payment.amount, currency)}</ThemedText>
        <ThemedText variant="footnote" numberOfLines={2}>{sub}</ThemedText>
        {payment.receiptNumber && (
          <ThemedText variant="footnote" color="success">
            {t('invoices.receipt.badge', { number: payment.receiptNumber, date: formatDate(payment.receiptDate ?? payment.paymentDate) })}
          </ThemedText>
        )}
        {onIssueReceipt && (
          <Button
            title={t('invoices.receipt.issue')}
            variant="ghost"
            size="sm"
            onPress={onIssueReceipt}
            style={styles.receiptButton}
          />
        )}
      </View>
      {onShareReceipt && (
        <IconButton icon="receipt-outline" size={36} accessibilityLabel={t('invoices.receipt.downloadPdf')} onPress={onShareReceipt} />
      )}
      {canDelete && (
        <IconButton icon="trash-outline" size={36} accessibilityLabel={t('common.delete')} onPress={onDelete} />
      )}
    </View>
  );
}

function getFileIcon(mimeType: string | null): keyof typeof Ionicons.glyphMap {
  if (!mimeType) return 'document-outline';
  if (mimeType.includes('pdf')) return 'document-text-outline';
  if (mimeType.includes('image')) return 'image-outline';
  if (mimeType.includes('xml')) return 'code-outline';
  return 'document-outline';
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

const styles = StyleSheet.create({
  flexMin: { flex: 1, minWidth: 0 },
  sectionTight: { marginTop: spacing.sm },
  inlineRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: 44, paddingHorizontal: spacing.md },
  inlineTight: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  messageRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm, paddingHorizontal: spacing.md, paddingVertical: spacing.smd },
  messageIcon: { marginTop: 2 },
  textRow: { paddingHorizontal: spacing.md, paddingVertical: spacing.smd },
  progressRow: { paddingHorizontal: spacing.md, paddingBottom: spacing.smd },
  progressTrack: { height: 4, borderRadius: 2, overflow: 'hidden' },
  progressFill: { height: 4, borderRadius: 2 },
  paymentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    minHeight: 60,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  receiptButton: { alignSelf: 'flex-start', marginLeft: -spacing.smd },
  emailHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.smd,
    minHeight: 60,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  emailRight: { alignItems: 'flex-end', flexShrink: 0 },
  emailBody: { paddingHorizontal: spacing.md, paddingVertical: spacing.smd, gap: spacing.xs },
  emailMeta: { marginBottom: spacing.sm, gap: 2 },
  timeline: { paddingHorizontal: spacing.md, paddingTop: spacing.smd },
  timelineItem: { flexDirection: 'row', minHeight: 48 },
  timelineRail: { width: 20, alignItems: 'center' },
  timelineDot: { width: 10, height: 10, borderRadius: 5, marginTop: 5 },
  timelineDotSmall: { width: 8, height: 8, borderRadius: 4 },
  timelineLine: { width: 2, flex: 1, marginTop: 4, borderRadius: 1 },
  timelineContent: { flex: 1, paddingLeft: spacing.sm, paddingBottom: spacing.smd },
  nextInvoiceHint: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.sm,
    gap: spacing.xs,
  },
});
