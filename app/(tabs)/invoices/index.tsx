import React, { useState, useCallback, useMemo, useRef } from 'react';
import {
  View,
  Pressable,
  StyleSheet,
  ActivityIndicator,
  Platform,
} from 'react-native';
import { PullRefreshControl } from '../../../src/components/ui/PullRefreshControl';
import { FlashList, type FlashListRef } from '@shopify/flash-list';
import { showToast, confirm, showActionSheet } from '../../../src/utils/feedback';
import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter, useLocalSearchParams } from 'expo-router';
import type { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import DateTimePicker, { DateTimePickerEvent } from '@react-native-community/datetimepicker';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import { invoiceApi } from '../../../src/api/invoices';
import { useCompanyStore } from '../../../src/stores/companyStore';
import { useAuthStore } from '../../../src/stores/authStore';
import { getApiBaseUrl, PAGINATION } from '../../../src/utils/constants';
import {
  Button,
  Chip,
  IconButton,
  ListRow,
  ScreenHeader,
  SegmentedControl,
  Section,
  ThemedText,
} from '../../../src/components/ui';
import { Icon } from '../../../src/components/ui/Icon';
import { SearchInput } from '../../../src/components/ui/SearchInput';
import { SkeletonListItem } from '../../../src/components/ui/Skeleton';
import {
  GroupedRow,
  GroupLabel,
  buildGroupedItems,
  useSwipeCoordinator,
  type GroupedItem,
  type SwipeAction,
} from '../../../src/components/lists/GroupedRow';
import { FilterSheet, FilterGroup } from '../../../src/components/lists/FilterSheet';
import {
  AndroidFab,
  EmptySteps,
  ListEmpty,
  headerAddAction,
  useListBottomInset,
  useListFloatingOffset,
} from '../../../src/components/lists/ListChrome';
import { formatDate } from '../../../src/utils/date';
import { formatMoney } from '../../../src/utils/money';
import { daysOverdue, formatAmount, invoiceStatusTone, monthGroup } from '../../../src/utils/documentTone';
import { spacing, borderRadius, shadows } from '../../../src/theme';
import { useTheme } from '../../../src/hooks/useTheme';
import { InvoiceDirection, DocumentStatus } from '../../../src/types/enums';
import { useTabPress } from '../../../src/hooks/useTabPress';
import { usePermissions } from '../../../src/hooks/usePermissions';
import { useModules, MODULE_KEYS } from '../../../src/hooks/useModules';
import { P } from '../../../src/utils/permissions';
import type { Invoice } from '../../../src/types';
import { isValidIban } from '../../../src/utils/sepaEpcQr';
import { InvoicesQrPayModal } from '../../../src/components/InvoicesQrPayModal';

const REFUNDABLE_STATUSES: DocumentStatus[] = [
  DocumentStatus.VALIDATED,
  DocumentStatus.SYNCED,
  DocumentStatus.ISSUED,
  DocumentStatus.SENT_TO_PROVIDER,
];
type FilterKey = 'all' | 'unpaid' | 'incoming' | 'outgoing' | DocumentStatus;

/** Filters listed in the sheet; the first four also sit in the segmented control. */
const FILTERS: { key: FilterKey; label: string }[] = [
  { key: 'all', label: 'invoices.filterAll' },
  { key: 'outgoing', label: 'common.outgoing' },
  { key: 'incoming', label: 'common.incoming' },
  { key: DocumentStatus.OVERDUE, label: 'invoices.filterOverdue' },
  { key: DocumentStatus.SYNCED, label: 'invoices.filterSynced' },
  { key: DocumentStatus.PAID, label: 'invoices.filterPaid' },
  { key: DocumentStatus.CANCELLED, label: 'invoices.filterCancelled' },
];

const SEGMENT_KEYS: FilterKey[] = ['all', 'outgoing', 'incoming', DocumentStatus.OVERDUE];

function toDateString(d: Date): string {
  return d.toISOString().split('T')[0];
}

function formatShortDate(d: Date): string {
  return d.toLocaleDateString('ro-RO', { day: '2-digit', month: 'short' });
}

interface DateShortcut {
  key: string;
  label: string;
  getRange: () => { from: Date; to: Date };
}

const DATE_SHORTCUTS: DateShortcut[] = [
  {
    key: '7d',
    label: 'invoices.dateRange7Days',
    getRange: () => {
      const to = new Date();
      const from = new Date();
      from.setDate(from.getDate() - 7);
      return { from, to };
    },
  },
  {
    key: '30d',
    label: 'invoices.dateRange30Days',
    getRange: () => {
      const to = new Date();
      const from = new Date();
      from.setDate(from.getDate() - 30);
      return { from, to };
    },
  },
  {
    key: 'this_month',
    label: 'invoices.dateRangeCurrentMonth',
    getRange: () => {
      const now = new Date();
      const from = new Date(now.getFullYear(), now.getMonth(), 1);
      return { from, to: now };
    },
  },
  {
    key: 'last_month',
    label: 'invoices.dateRangeLastMonth',
    getRange: () => {
      const now = new Date();
      const from = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      const to = new Date(now.getFullYear(), now.getMonth(), 0);
      return { from, to };
    },
  },
  {
    key: 'this_quarter',
    label: 'invoices.dateRangeCurrentQuarter',
    getRange: () => {
      const now = new Date();
      const q = Math.floor(now.getMonth() / 3);
      const from = new Date(now.getFullYear(), q * 3, 1);
      return { from, to: now };
    },
  },
  {
    key: 'last_quarter',
    label: 'invoices.dateRangeLastQuarter',
    getRange: () => {
      const now = new Date();
      const q = Math.floor(now.getMonth() / 3);
      const from = new Date(now.getFullYear(), (q - 1) * 3, 1);
      const to = new Date(now.getFullYear(), q * 3, 0);
      return { from, to };
    },
  },
  {
    key: 'this_year',
    label: 'invoices.dateRangeCurrentYear',
    getRange: () => {
      const now = new Date();
      const from = new Date(now.getFullYear(), 0, 1);
      return { from, to: now };
    },
  },
];
export default function InvoiceListScreen() {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const { can } = usePermissions();
  const { isModuleEnabled } = useModules();
  const router = useRouter();
  const flatListRef = useRef<FlashListRef<any>>(null);
  const openSwipeableRef = useSwipeCoordinator();
  const listBottomInset = useListBottomInset();
  const floatingOffset = useListFloatingOffset();
  const companies = useCompanyStore((s) => s.companies);
  const companyLoading = useCompanyStore((s) => s.isLoading);
  const selectedCompanyId = useCompanyStore((s) => s.selectedCompanyId);

  const defaultCurrency = useCompanyStore((s) => s.currentCompany()?.defaultCurrency || 'RON');

  // Allow the dashboard (and other deep links) to pre-select a filter via
  // `/(tabs)/invoices?filter=<key>` — e.g. tapping a "Ciorna" badge there
  // should open this list already filtered to drafts.
  const params = useLocalSearchParams<{ filter?: string }>();
  const initialFilter = (params.filter as FilterKey | undefined) ?? 'all';

  const [search, setSearch] = useState('');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [activeFilter, setActiveFilter] = useState<FilterKey>(initialFilter);
  const [currencyFilter, setCurrencyFilter] = useState(defaultCurrency);


  // Multi-select state
  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  // Date range
  const [dateFrom, setDateFrom] = useState<Date | null>(null);
  const [dateTo, setDateTo] = useState<Date | null>(null);
  const [showDatePicker, setShowDatePicker] = useState<'from' | 'to' | null>(null);
  const [activeDateShortcut, setActiveDateShortcut] = useState<string | null>(null);

  // Derive direction & status from unified filter
  const direction = activeFilter === 'incoming' || activeFilter === 'outgoing' ? activeFilter : undefined;
  const isPaidFilter = activeFilter === DocumentStatus.PAID
    ? true
    : activeFilter === 'unpaid'
      ? false
      : undefined;
  const isOverdueFilter = activeFilter === DocumentStatus.OVERDUE ? true : undefined;
  const statusFilter = !direction && isPaidFilter === undefined && !isOverdueFilter && activeFilter !== 'all' && activeFilter !== 'unpaid' ? activeFilter : undefined;

  const queryParams = useMemo(() => ({
    search: search || undefined,
    direction,
    status: statusFilter,
    isPaid: isPaidFilter,
    isOverdue: isOverdueFilter,
    dateFrom: dateFrom ? toDateString(dateFrom) : undefined,
    dateTo: dateTo ? toDateString(dateTo) : undefined,
    currency: currencyFilter || undefined,
    sort: 'issueDate' as const,
    order: 'desc' as const,
  }), [search, direction, statusFilter, isPaidFilter, isOverdueFilter, dateFrom, dateTo, currencyFilter]);

  const {
    data,
    isLoading,
    isRefetching,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
    refetch,
  } = useInfiniteQuery({
    queryKey: ['invoices', selectedCompanyId, queryParams],
    queryFn: ({ pageParam = 1 }) =>
      invoiceApi.list({
        page: pageParam,
        limit: PAGINATION.DEFAULT_LIMIT,
        ...queryParams,
      }).then((r) => r.data),
    getNextPageParam: (lastPage) => {
      const totalPages = Math.ceil(lastPage.total / lastPage.limit);
      return lastPage.page < totalPages ? lastPage.page + 1 : undefined;
    },
    initialPageParam: 1,
    enabled: !!selectedCompanyId,
  });

  const invoices = data?.pages.flatMap((p) => p.data) ?? [];
  const totalCount = data?.pages[0]?.total ?? 0;
  const distinctCurrencies = data?.pages[0]?.distinctCurrencies ?? [];
  const totalReceivable = Number(data?.pages[0]?.totals?.totalReceivable ?? 0);
  const listCurrency = data?.pages[0]?.currency ?? currencyFilter;
  const { onScroll } = useTabPress('invoices', flatListRef, refetch);

  const [exportingCsv, setExportingCsv] = useState(false);
  const [exportingZip, setExportingZip] = useState(false);

  const hasActiveFilters = activeFilter !== 'all' || !!search || !!dateFrom || !!dateTo;
  const hiddenStatusActive = activeFilter !== 'all' && !SEGMENT_KEYS.includes(activeFilter);
  const currencyActive = currencyFilter !== defaultCurrency;
  const sheetFilterCount = (hiddenStatusActive ? 1 : 0) + (dateFrom || dateTo ? 1 : 0) + (currencyActive ? 1 : 0);
  const anyFilterChip = hiddenStatusActive || !!dateFrom || !!dateTo || currencyActive;

  function openExportMenu() {
    showActionSheet({
      title: 'Export',
      message: hasActiveFilters ? t('invoices.exportFilteredOnly') : undefined,
      actions: [
        {
          label: `${t('invoices.exportCsv')} (${t('invoices.invoiceCount', { count: totalCount })})`,
          icon: 'document-text-outline',
          onPress: handleExportCsv,
        },
        {
          label: `${t('invoices.exportZip')} (XML + PDF)`,
          icon: 'archive-outline',
          onPress: handleExportZip,
        },
      ],
    });
  }

  async function handleExportCsv() {
    setExportingCsv(true);

    try {
      const token = useAuthStore.getState().token;
      const companyId = useCompanyStore.getState().selectedCompanyId;
      const baseUrl = getApiBaseUrl();

      const params = new URLSearchParams();
      if (queryParams.search) params.set('search', queryParams.search);
      if (queryParams.direction) params.set('direction', queryParams.direction);
      if (queryParams.status) params.set('status', queryParams.status);
      if (queryParams.isPaid) params.set('isPaid', 'true');
      if (queryParams.isOverdue) params.set('isOverdue', 'true');
      if (queryParams.dateFrom) params.set('dateFrom', queryParams.dateFrom);
      if (queryParams.dateTo) params.set('dateTo', queryParams.dateTo);
      const qs = params.toString();

      const fileUri = `${FileSystem.cacheDirectory}facturi-${new Date().toISOString().split('T')[0]}.csv`;
      const result = await FileSystem.downloadAsync(
        `${baseUrl}/v1/invoices/export/csv${qs ? '?' + qs : ''}`,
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

      setExportingCsv(false);
      const canShare = await Sharing.isAvailableAsync();
      if (canShare) {
        await Sharing.shareAsync(result.uri, { mimeType: 'text/csv', UTI: 'public.comma-separated-values-text' });
      }
    } catch (err) {
      console.warn('[CSV Export]', err);
      showToast.error(t('error.generic'));
    } finally {
      setExportingCsv(false);
    }
  }

  async function handleExportZip() {
    if (invoices.length === 0) return;
    setExportingZip(true);
    try {
      const ids = invoices.map((inv) => inv.id);
      await invoiceApi.exportZip(ids);
      showToast.success(t('invoices.exportZip'), t('invoices.exportZipStarted'));
    } catch (err) {
      console.warn('[ZIP Export]', err);
      showToast.error(t('error.generic'));
    } finally {
      setExportingZip(false);
    }
  }

  function resetFilters() {
    setActiveFilter('all');
    setSearch('');
    setCurrencyFilter(defaultCurrency);
    clearDateRange();
  }

  function openExportFromSheet() {
    setFiltersOpen(false);
    // The sheet has to finish closing before the action sheet can present on iOS.
    setTimeout(openExportMenu, 350);
  }

  function openDatePickerFromSheet() {
    setFiltersOpen(false);
    // The filter sheet has to finish closing before the date sheet can present on iOS.
    setTimeout(() => setShowDatePicker('from'), 350);
  }

  function handleDateChange(type: 'from' | 'to', event: DateTimePickerEvent, selectedDate?: Date) {
    if (event.type === 'set' && selectedDate) {
      setActiveDateShortcut(null);
      if (type === 'from') {
        setDateFrom(selectedDate);
        // Auto-advance to "to" picker after selecting "from"
        if (Platform.OS === 'ios') setShowDatePicker('to');
      } else {
        setDateTo(selectedDate);
      }
    }
    // Android modal auto-dismisses — don't unmount the overlay
  }

  function clearDateRange() {
    setDateFrom(null);
    setDateTo(null);
    setActiveDateShortcut(null);
  }

  function applyDateShortcut(key: string) {
    const shortcut = DATE_SHORTCUTS.find((s) => s.key === key);
    if (!shortcut) return;
    if (activeDateShortcut === key) {
      clearDateRange();
      return;
    }
    const { from, to } = shortcut.getRange();
    setDateFrom(from);
    setDateTo(to);
    setActiveDateShortcut(key);
  }

  const queryClient = useQueryClient();

  // --- Selection helpers ---
  function toggleSelection(id: string) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      if (next.size === 0) setSelectionMode(false);
      return next;
    });
  }

  function selectAll() {
    setSelectedIds(new Set(invoices.map((inv) => inv.id)));
  }

  function exitSelectionMode() {
    setSelectionMode(false);
    setSelectedIds(new Set());
  }

  function enterSelectionMode(id: string) {
    setSelectionMode(true);
    setSelectedIds(new Set([id]));
  }

  // Compute eligible counts for bulk actions
  const selectedInvoices = useMemo(
    () => invoices.filter((inv) => selectedIds.has(inv.id)),
    [invoices, selectedIds],
  );

  const CANCEL_ELIGIBLE: string[] = [DocumentStatus.DRAFT, DocumentStatus.ISSUED];
  const STORNO_ELIGIBLE: string[] = [
    DocumentStatus.ISSUED,
    DocumentStatus.SENT_TO_PROVIDER,
    DocumentStatus.VALIDATED,
    DocumentStatus.SYNCED,
  ];
  const DELETE_ELIGIBLE: string[] = [DocumentStatus.DRAFT, DocumentStatus.CANCELLED];

  const eligibleMarkPaid = useMemo(
    () => selectedInvoices.filter((inv) => !inv.paidAt && Number(inv.balance) > 0),
    [selectedInvoices],
  );
  const eligibleCancel = useMemo(
    () => selectedInvoices.filter((inv) => CANCEL_ELIGIBLE.includes(inv.status)),
    [selectedInvoices],
  );
  const eligibleStorno = useMemo(
    () =>
      selectedInvoices.filter(
        (inv) =>
          inv.direction === InvoiceDirection.OUTGOING &&
          STORNO_ELIGIBLE.includes(inv.status) &&
          !inv.parentDocumentId,
      ),
    [selectedInvoices],
  );
  const eligibleDelete = useMemo(
    () => selectedInvoices.filter((inv) => DELETE_ELIGIBLE.includes(inv.status)),
    [selectedInvoices],
  );
  const eligibleFinalize = useMemo(
    () => selectedInvoices.filter((inv) => inv.status === DocumentStatus.DRAFT),
    [selectedInvoices],
  );

  const selectedIncomingUnpaid = useMemo(
    () => selectedInvoices.filter(
      (inv) =>
        inv.direction === InvoiceDirection.INCOMING &&
        inv.status !== DocumentStatus.DRAFT &&
        inv.status !== DocumentStatus.CANCELLED &&
        Number(inv.balance || 0) > 0,
    ),
    [selectedInvoices],
  );

  const qrPayWithIban = useMemo(
    () => selectedIncomingUnpaid.filter((inv) =>
      isValidIban(inv.payeeBankAccount ?? inv.supplier?.bankAccount),
    ),
    [selectedIncomingUnpaid],
  );

  const qrPaySupplierIds = useMemo(() => {
    const ids = new Set<string>();
    for (const inv of qrPayWithIban) {
      if (inv.supplier?.id) ids.add(inv.supplier.id);
    }
    return ids;
  }, [qrPayWithIban]);

  const qrPayMixedCurrency = useMemo(() => {
    const currencies = new Set(qrPayWithIban.map((i) => i.currency));
    return currencies.size > 1;
  }, [qrPayWithIban]);

  const qrPayEnabled =
    qrPayWithIban.length > 0 && qrPaySupplierIds.size === 1 && !qrPayMixedCurrency;

  const [qrPayOpen, setQrPayOpen] = useState(false);

  const handleQrPay = useCallback(() => {
    if (!qrPayEnabled) {
      if (qrPayWithIban.length === 0) {
        showToast.info(t('qrPay.noIban'));
      } else if (qrPaySupplierIds.size > 1) {
        showToast.info(t('qrPay.differentSuppliers'));
      } else if (qrPayMixedCurrency) {
        showToast.info(t('qrPay.differentCurrencies'));
      }
      return;
    }
    setQrPayOpen(true);
  }, [qrPayEnabled, qrPayWithIban.length, qrPaySupplierIds.size, qrPayMixedCurrency, t]);

  // --- Bulk mutations ---
  const bulkMarkPaidMutation = useMutation({
    mutationFn: (ids: string[]) => {
      const today = new Date().toISOString().split('T')[0];
      return invoiceApi.bulkMarkPaid(ids, 'bank_transfer', today).then((r) => r.data);
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['invoices'] });
      showToast.success(t('invoices.invoiceCount', { count: data.marked }) + ' ' + t('invoices.markedPaid'));
      exitSelectionMode();
    },
    onError: () => showToast.error(t('error.generic')),
  });

  const bulkCancelMutation = useMutation({
    mutationFn: (ids: string[]) => invoiceApi.bulkCancel(ids).then((r) => r.data),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['invoices'] });
      showToast.success(t('invoices.invoiceCount', { count: data.cancelled }) + ' ' + t('invoices.cancelAction').toLowerCase());
      exitSelectionMode();
    },
    onError: () => showToast.error(t('error.generic')),
  });

  const bulkStornoMutation = useMutation({
    mutationFn: (ids: string[]) => invoiceApi.bulkStorno(ids).then((r) => r.data),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['invoices'] });
      showToast.success(t('invoices.invoiceCount', { count: data.created }) + ' ' + t('invoices.stornoAction').toLowerCase());
      exitSelectionMode();
    },
    onError: () => showToast.error(t('error.generic')),
  });

  const bulkDeleteMutation = useMutation({
    mutationFn: (ids: string[]) => invoiceApi.bulkDelete(ids).then((r) => r.data),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['invoices'] });
      showToast.success(t('invoices.invoiceCount', { count: data.deleted }) + ' ' + t('common.delete').toLowerCase());
      exitSelectionMode();
    },
    onError: () => showToast.error(t('error.generic')),
  });

  const bulkFinalizeMutation = useMutation({
    mutationFn: (ids: string[]) => invoiceApi.bulkFinalize(ids).then((r) => r.data),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['invoices'] });
      showToast.success(t('invoices.invoiceCount', { count: data.issued }) + ' ' + t('invoices.finalizeAction').toLowerCase());
      exitSelectionMode();
    },
    onError: () => showToast.error(t('error.generic')),
  });

  const isBulkLoading =
    bulkMarkPaidMutation.isPending ||
    bulkCancelMutation.isPending ||
    bulkStornoMutation.isPending ||
    bulkDeleteMutation.isPending ||
    bulkFinalizeMutation.isPending;

  async function handleBulkMarkPaid() {
    if (
      await confirm({
        title: t('invoices.markAsPaidTitle'),
        message: t('invoices.markAsPaidConfirm', { count: eligibleMarkPaid.length }),
        confirmLabel: t('invoices.markAsPaid'),
      })
    ) {
      bulkMarkPaidMutation.mutate(eligibleMarkPaid.map((inv) => inv.id));
    }
  }

  async function handleBulkCancel() {
    if (
      await confirm({
        title: t('invoices.cancelInvoices'),
        message: t('invoices.cancelInvoicesConfirm', { count: eligibleCancel.length }),
        confirmLabel: t('invoices.cancelAction'),
        destructive: true,
      })
    ) {
      bulkCancelMutation.mutate(eligibleCancel.map((inv) => inv.id));
    }
  }

  async function handleBulkStorno() {
    if (
      await confirm({
        title: t('invoices.stornoInvoices'),
        message: t('invoices.stornoInvoicesConfirm', { count: eligibleStorno.length }),
        confirmLabel: t('invoices.stornoAction'),
        destructive: true,
      })
    ) {
      bulkStornoMutation.mutate(eligibleStorno.map((inv) => inv.id));
    }
  }

  async function handleBulkDelete() {
    if (
      await confirm({
        title: t('invoices.deleteInvoices'),
        message: t('invoices.deleteInvoicesConfirm', { count: eligibleDelete.length }),
        confirmLabel: t('common.delete'),
        destructive: true,
      })
    ) {
      bulkDeleteMutation.mutate(eligibleDelete.map((inv) => inv.id));
    }
  }

  async function handleBulkFinalize() {
    if (
      await confirm({
        title: t('invoices.finalizeInvoices'),
        message: t('invoices.finalizeInvoicesConfirm', { count: eligibleFinalize.length }),
        confirmLabel: t('invoices.finalizeAction'),
      })
    ) {
      bulkFinalizeMutation.mutate(eligibleFinalize.map((inv) => inv.id));
    }
  }

  async function handleDelete(item: Invoice) {
    openSwipeableRef.current?.close();
    if (await confirm({
      title: t('invoices.deleteInvoice'),
      message: t('invoices.deleteConfirm'),
      confirmLabel: t('common.delete'),
      destructive: true,
    })) {
      try {
        await invoiceApi.delete(item.id);
        queryClient.invalidateQueries({ queryKey: ['invoices'] });
      } catch {
        showToast.error(t('error.generic'));
      }
    }
  }

  async function handleTogglePaid(item: Invoice) {
    openSwipeableRef.current?.close();
    try {
      if (item.paidAt) {
        await invoiceApi.markUnpaid(item.id);
        showToast.success(t('invoices.markedUnpaid'));
      } else {
        const ok = await confirm({
          title: t('invoices.markAsPaid'),
          message: t('invoices.markPaidConfirm', { number: item.number, amount: formatMoney(item.total, item.currency) }),
          confirmLabel: t('invoices.markAsPaid'),
        });
        if (!ok) return;
        const today = new Date().toISOString().split('T')[0];
        await invoiceApi.markPaid(item.id, today, 'transfer');
        showToast.success(t('invoices.markedPaid'));
      }
      queryClient.invalidateQueries({ queryKey: ['invoices'] });
    } catch {
      showToast.error(t('error.generic'));
    }
  }

  const groupedItems = useMemo(
    () => buildGroupedItems<Invoice>(invoices, (inv) => inv.id, (inv) => monthGroup(inv.issueDate)),
    [invoices],
  );

  const renderItem = useCallback(({ item: entry }: { item: GroupedItem<Invoice> }) => {
    if (entry.type === 'label') return <GroupLabel label={entry.label} />;
    const { item, first, last } = entry;

    const isIncoming = item.direction === InvoiceDirection.INCOMING;
    const counterparty = (isIncoming ? item.senderName : item.receiverName) || '-';
    const isSelected = selectedIds.has(item.id);

    const isRefundable =
      !isIncoming &&
      REFUNDABLE_STATUSES.includes(item.status as DocumentStatus) &&
      !item.cancelledAt &&
      !item.parentDocumentId;
    const isDeletable = item.status === 'draft' || item.status === 'cancelled';

    const overdueDays =
      !item.paidAt &&
      item.status !== DocumentStatus.DRAFT &&
      item.status !== DocumentStatus.CANCELLED &&
      item.status !== DocumentStatus.REJECTED
        ? daysOverdue(item.dueDate)
        : 0;
    const statusText = item.paidAt
      ? t('documentStatus.paid')
      : overdueDays > 0
        ? t('invoices.overdueDays', { count: overdueDays })
        : t(`documentStatus.${item.status}`);
    const statusTone = item.paidAt ? 'secondary' : overdueDays > 0 ? 'error' : invoiceStatusTone(item.status);
    const amount = formatAmount(item.total) + (item.currency !== currencyFilter ? ` ${item.currency}` : '');
    const directionLabel = isIncoming ? t('invoiceDirection.incoming') : t('invoiceDirection.outgoing');

    const swipeLeft: SwipeAction[] = can(P.PAYMENT_CREATE)
      ? [
          {
            key: 'paid',
            label: item.paidAt ? t('invoices.unpaid') : t('invoices.markAsPaid'),
            icon: item.paidAt ? 'close-circle-outline' : 'checkmark-circle-outline',
            tone: item.paidAt ? 'neutral' : 'success',
            onPress: () => handleTogglePaid(item),
          },
        ]
      : [];

    const swipeRight: SwipeAction[] = [
      {
        key: 'copy',
        label: t('invoices.copy'),
        icon: 'copy-outline',
        tone: 'primary',
        onPress: () => router.push(`/(tabs)/invoices/new?copyOf=${item.id}`),
      },
    ];
    if (isRefundable) {
      swipeRight.push({
        key: 'refund',
        label: t('invoices.stornoAction'),
        icon: 'return-down-back-outline',
        tone: 'warning',
        onPress: () => router.push(`/(tabs)/invoices/new?refundOf=${item.id}`),
      });
    }
    if (isDeletable) {
      swipeRight.push({
        key: 'delete',
        label: t('common.delete'),
        icon: 'trash-outline',
        tone: 'error',
        onPress: () => handleDelete(item),
      });
    }

    return (
      <GroupedRow
        first={first}
        last={last}
        title={counterparty}
        subtitle={`${item.number} · ${formatDate(item.issueDate)}`}
        subtitleLeading={<Icon name={isIncoming ? 'arrow-down' : 'arrow-up'} size={12} color={colors.textSecondary} />}
        amount={amount}
        status={statusText}
        statusTone={statusTone}
        selectionMode={selectionMode}
        selected={isSelected}
        accessibilityLabel={`${counterparty}, ${directionLabel}, ${item.number}, ${formatMoney(item.total, item.currency)}, ${statusText}`}
        onPress={() => (selectionMode ? toggleSelection(item.id) : router.push(`/(tabs)/invoices/${item.id}`))}
        onLongPress={selectionMode ? undefined : () => enterSelectionMode(item.id)}
        swipeLeft={swipeLeft}
        swipeRight={swipeRight}
        openSwipeRef={openSwipeableRef}
      />
    );
  }, [router, t, queryClient, selectionMode, selectedIds, can, colors, currencyFilter]);

  const addAllowed = !!selectedCompanyId && !selectionMode && can(P.INVOICE_CREATE);
  const goCreate = () => router.push('/(tabs)/invoices/new');

  // No companies: show the add-company prompt
  if (!companyLoading && companies.length === 0) {
    return (
      <View style={[styles.screen, { backgroundColor: colors.groupedBackground }]}>
        <ScreenHeader title={t('invoices.title')} />
        <NoCompanyState onAdd={() => router.push('/(tabs)/menu/companies')} />
      </View>
    );
  }

  const subtitle = totalCount > 0
    ? [
        t('invoices.invoiceCount', { count: totalCount }),
        totalReceivable > 0 ? `${formatMoney(totalReceivable, listCurrency)} ${t('invoices.toCollect')}` : null,
      ].filter(Boolean).join(' · ')
    : undefined;

  const showReset = hasActiveFilters || currencyActive;

  return (
    <View style={[styles.screen, { backgroundColor: colors.groupedBackground }]}>
      {selectionMode ? (
        <ScreenHeader
          title={t('invoices.selectedCount', { count: selectedIds.size })}
          actions={
            <>
              <Button title={t('invoices.selectAll')} variant="ghost" size="sm" onPress={selectAll} />
              <IconButton icon="close" variant="filled" accessibilityLabel={t('common.close')} onPress={exitSelectionMode} />
            </>
          }
        />
      ) : (
        <ScreenHeader
          title={t('invoices.title')}
          subtitle={subtitle}
          actions={
            <>
              <IconButton
                icon="options-outline"
                variant="filled"
                badge={sheetFilterCount}
                accessibilityLabel={t('common.filters')}
                onPress={() => setFiltersOpen(true)}
              />
              {exportingCsv || exportingZip ? <ActivityIndicator size="small" color={colors.primary} /> : null}
              {headerAddAction(addAllowed, goCreate, t('invoices.create'))}
            </>
          }
        />
      )}

      <SearchInput
        value={search}
        onChangeText={setSearch}
        placeholder={t('invoices.searchPlaceholderLong')}
        accessibilityLabel={t('common.search')}
      />

      <SegmentedControl
        style={styles.segments}
        accessibilityLabel={t('common.filters')}
        options={SEGMENT_KEYS.map((k) => ({ value: k as string, label: t(FILTERS.find((f) => f.key === k)!.label) }))}
        value={SEGMENT_KEYS.includes(activeFilter) ? (activeFilter as string) : ''}
        onChange={(v) => setActiveFilter(v as FilterKey)}
      />

      {(anyFilterChip || showReset) && (
        <View style={styles.activeRow}>
          {hiddenStatusActive && (
            <Chip
              selected
              label={t(FILTERS.find((f) => f.key === activeFilter)?.label ?? 'invoices.filterAll')}
              onPress={() => setActiveFilter('all')}
            />
          )}
          {(dateFrom || dateTo) && (
            <Chip
              selected
              icon="calendar-outline"
              label={`${dateFrom ? formatShortDate(dateFrom) : '...'} – ${dateTo ? formatShortDate(dateTo) : '...'}`}
              accessibilityLabel={t('common.clearDate')}
              onPress={clearDateRange}
            />
          )}
          {currencyActive && <Chip selected label={currencyFilter} onPress={() => setCurrencyFilter(defaultCurrency)} />}
          {showReset && <Button title={t('common.resetFilters')} variant="ghost" size="sm" onPress={resetFilters} />}
        </View>
      )}

      {/* Invoice list */}
      <View style={styles.listArea}>
        {isLoading ? (
          <View style={styles.skeletons}>
            {Array.from({ length: 5 }).map((_, i) => (
              <SkeletonListItem key={i} />
            ))}
          </View>
        ) : (
          <FlashList
            ref={flatListRef}
            data={groupedItems}
            renderItem={renderItem}
            keyExtractor={(entry) => entry.key}
            getItemType={(entry) => entry.type}
            ListEmptyComponent={
              hasActiveFilters || currencyActive
                ? (
                  <ListEmpty
                    icon="search-outline"
                    title={t('invoices.noInvoicesFound')}
                    description={t('invoices.noInvoicesFoundDesc')}
                    actionLabel={t('common.resetFilters')}
                    onAction={resetFilters}
                  />
                )
                : <NoInvoicesState onSync={isModuleEnabled(MODULE_KEYS.EFACTURA) ? () => router.push('/(tabs)/efactura') : undefined} />
            }
            onEndReached={() => { if (hasNextPage && !isFetchingNextPage) fetchNextPage(); }}
            onEndReachedThreshold={0.5}
            onScroll={onScroll}
            scrollEventThrottle={16}
            refreshControl={<PullRefreshControl refreshing={isRefetching} onRefresh={() => queryClient.invalidateQueries({ queryKey: ['invoices'] })} />}
            contentContainerStyle={{ paddingBottom: listBottomInset }}
            showsVerticalScrollIndicator={false}
          />
        )}
      </View>

      {/* Bulk action bar */}
      {selectionMode && selectedIds.size > 0 && (
        <View
          style={[
            styles.bulkBar,
            shadows.overlay,
            { backgroundColor: colors.surface, bottom: spacing.md + floatingOffset },
          ]}
        >
          {isBulkLoading && (
            <View style={[styles.bulkLoading, { backgroundColor: colors.surface }]}>
              <ActivityIndicator size="small" color={colors.primary} />
            </View>
          )}
          {eligibleMarkPaid.length > 0 && can(P.PAYMENT_CREATE) && (
            <BulkAction
              icon="cash-outline"
              color={colors.success}
              label={`${t('invoices.markAsPaid')} (${eligibleMarkPaid.length})`}
              onPress={handleBulkMarkPaid}
              disabled={isBulkLoading}
            />
          )}
          {selectedIncomingUnpaid.length > 0 && (
            <BulkAction
              icon="qr-code-outline"
              color={colors.primary}
              label={`${t('qrPay.action')} (${qrPayEnabled ? qrPayWithIban.length : selectedIncomingUnpaid.length})`}
              onPress={handleQrPay}
              disabled={isBulkLoading}
              dimmed={!qrPayEnabled}
            />
          )}
          {eligibleCancel.length > 0 && (
            <BulkAction
              icon="close-circle-outline"
              color={colors.warning}
              label={`${t('invoices.cancelAction')} (${eligibleCancel.length})`}
              onPress={handleBulkCancel}
              disabled={isBulkLoading}
            />
          )}
          {eligibleStorno.length > 0 && (
            <BulkAction
              icon="document-text-outline"
              color={colors.text}
              label={`${t('invoices.stornoAction')} (${eligibleStorno.length})`}
              onPress={handleBulkStorno}
              disabled={isBulkLoading}
            />
          )}
          {eligibleFinalize.length > 0 && can(P.INVOICE_ISSUE) && (
            <BulkAction
              icon="checkmark-done-outline"
              color={colors.primary}
              label={`${t('invoices.finalizeAction')} (${eligibleFinalize.length})`}
              onPress={handleBulkFinalize}
              disabled={isBulkLoading}
            />
          )}
          {eligibleDelete.length > 0 && (
            <BulkAction
              icon="trash-outline"
              color={colors.error}
              label={`${t('common.delete')} (${eligibleDelete.length})`}
              onPress={handleBulkDelete}
              disabled={isBulkLoading}
            />
          )}
        </View>
      )}

      <AndroidFab visible={addAllowed} onPress={goCreate} label={t('invoices.create')} bottomOffset={floatingOffset} />

      <FilterSheet
        visible={filtersOpen}
        onClose={() => setFiltersOpen(false)}
        title={t('common.filters')}
        doneLabel={t('invoices.dateApply')}
        resetLabel={showReset ? t('common.reset') : undefined}
        onReset={showReset ? resetFilters : undefined}
      >
        <FilterGroup title={t('common.status')}>
          {FILTERS.map((f) => (
            <Chip key={f.key} label={t(f.label)} selected={activeFilter === f.key} onPress={() => setActiveFilter(f.key)} />
          ))}
        </FilterGroup>
        {distinctCurrencies.length > 1 && (
          <FilterGroup title={t('common.currency')}>
            {distinctCurrencies.map((cur) => (
              <Chip key={cur} label={cur} selected={currencyFilter === cur} onPress={() => setCurrencyFilter(cur)} />
            ))}
          </FilterGroup>
        )}
        <FilterGroup title={t('invoices.dateRangeAction')}>
          {DATE_SHORTCUTS.map((s) => (
            <Chip key={s.key} label={t(s.label)} selected={s.key === activeDateShortcut} onPress={() => applyDateShortcut(s.key)} />
          ))}
          <Chip icon="calendar-outline" label={t('invoices.dateRangeAction')} selected={!!(dateFrom || dateTo) && !activeDateShortcut} onPress={openDatePickerFromSheet} />
        </FilterGroup>
        <FilterGroup title="Export">
          <Button
            title="Export"
            variant="secondary"
            icon="share-outline"
            disabled={totalCount === 0}
            onPress={openExportFromSheet}
          />
        </FilterGroup>
      </FilterSheet>

      <FilterSheet
        visible={!!showDatePicker}
        onClose={() => setShowDatePicker(null)}
        title={t('invoices.dateRangeAction')}
        doneLabel={t('invoices.dateApply')}
        resetLabel={dateFrom || dateTo ? t('common.clearDate') : undefined}
        onReset={dateFrom || dateTo ? () => { clearDateRange(); setShowDatePicker(null); } : undefined}
      >
        <FilterGroup title={t('invoices.dateRangeAction')}>
          {DATE_SHORTCUTS.map((s) => (
            <Chip
              key={s.key}
              label={t(s.label)}
              selected={s.key === activeDateShortcut}
              onPress={() => { applyDateShortcut(s.key); setShowDatePicker(null); }}
            />
          ))}
        </FilterGroup>

        <Section>
          {(['from', 'to'] as const).map((type) => {
            const value = type === 'from' ? dateFrom : dateTo;
            return (
              <ListRow
                key={type}
                title={t(type === 'from' ? 'invoices.dateFrom' : 'invoices.dateTo')}
                value={value ? formatShortDate(value) : '—'}
                onPress={() => setShowDatePicker(type)}
                style={showDatePicker === type ? { backgroundColor: colors.primaryTint } : undefined}
              />
            );
          })}
        </Section>

        {/* Native calendar: clamp `value` into [min, max] to avoid
            iOS NSInternalInconsistencyException: "Unable to set a visible
            month that is before the minimum or after the maximum date" */}
        {showDatePicker ? (
          <View style={[styles.pickerContainer, { backgroundColor: colors.surface }]}>
            {(() => {
              const rawValue = showDatePicker === 'from'
                ? (dateFrom ?? new Date())
                : (dateTo ?? new Date());
              const min = showDatePicker === 'to' && dateFrom ? dateFrom : undefined;
              const max = showDatePicker === 'from' && dateTo ? dateTo : new Date();
              let value = rawValue;
              if (min && value.getTime() < min.getTime()) value = min;
              if (max && value.getTime() > max.getTime()) value = max;
              return (
                <DateTimePicker
                  key={showDatePicker}
                  value={value}
                  mode="date"
                  display={Platform.OS === 'ios' ? 'inline' : 'default'}
                  onChange={(e, d) => {
                    const type = showDatePicker ?? 'from';
                    handleDateChange(type, e, d);
                  }}
                  maximumDate={max}
                  minimumDate={min}
                  locale="ro"
                />
              );
            })()}
          </View>
        ) : null}
      </FilterSheet>

      <InvoicesQrPayModal
        visible={qrPayOpen}
        invoices={qrPayWithIban}
        onClose={() => setQrPayOpen(false)}
      />
    </View>
  );
}

function BulkAction({
  icon,
  color,
  label,
  onPress,
  disabled,
  dimmed,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  color: string;
  label: string;
  onPress: () => void;
  disabled?: boolean;
  dimmed?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [styles.bulkAction, { opacity: dimmed ? 0.5 : pressed ? 0.6 : 1 }]}
    >
      <Icon name={icon} size={20} color={color} />
      <ThemedText variant="tabLabel" numberOfLines={2} style={[styles.bulkActionLabel, { color }]}>
        {label}
      </ThemedText>
    </Pressable>
  );
}

function NoCompanyState({ onAdd }: { onAdd: () => void }) {
  const { t } = useTranslation();
  return (
    <ListEmpty
      icon="business-outline"
      title={t('invoices.noCompany')}
      description={t('invoices.noCompanyDesc')}
      actionLabel={t('menu.addCompany')}
      actionIcon="add-circle-outline"
      onAction={onAdd}
    />
  );
}

function NoInvoicesState({ onSync }: { onSync?: () => void }) {
  const { t } = useTranslation();
  return (
    <ListEmpty
      icon="document-text-outline"
      title={t('invoices.noInvoicesYet')}
      description={t('invoices.noInvoicesYetDesc')}
      actionLabel={onSync ? t('invoices.goToEfactura') : undefined}
      actionIcon="sync-outline"
      onAction={onSync}
    >
      <EmptySteps steps={[t('invoices.noInvoicesStep1'), t('invoices.noInvoicesStep2'), t('invoices.noInvoicesStep3')]} />
    </ListEmpty>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  segments: { marginHorizontal: spacing.md, marginTop: spacing.smd },
  activeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.smd,
  },
  listArea: { flex: 1 },
  skeletons: { paddingTop: spacing.sm },

  // Calendar inside the date range sheet
  pickerContainer: {
    borderRadius: borderRadius.group,
    overflow: 'hidden',
  },

  // Bulk action bar
  bulkBar: {
    position: 'absolute',
    left: spacing.md,
    right: spacing.md,
    flexDirection: 'row',
    borderRadius: borderRadius.group,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.xs,
  },
  bulkAction: {
    flex: 1,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    paddingVertical: spacing.xs,
  },
  bulkActionLabel: { textAlign: 'center' },
  bulkLoading: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'center',
    alignItems: 'center',
    opacity: 0.8,
    borderRadius: borderRadius.group,
    zIndex: 1,
  },
});
