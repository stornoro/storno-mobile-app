/**
 * Tests for PendingSalesSheet — the offline-queue management sheet.
 *
 * Covered:
 *  1. Empty state when store has no sales for the company
 *  2. Renders one row per filtered sale (only companyId-matched sales appear)
 *  3. Status dot color — queued, syncing, failed produce different styles
 *  4. Retry now → receiptApi.create + receiptApi.issue; on success remove(saleId) + toast
 *  5. Discard with confirmation → confirm called; on confirm → remove(saleId)
 *  6. Retry hint: transient-failed with lastAttemptAt=60s ago → "auto-retry in X min"
 *     permanent failure → "manual retry only"
 *  7. Closes via X button → onClose called
 */

import './setup';

import React from 'react';
import { render, screen, fireEvent, act, waitFor } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

// ---------------------------------------------------------------------------
// Module-level mocks — must be declared before importing the component
// ---------------------------------------------------------------------------

jest.mock('../../../api/receipts', () => ({
  receiptApi: {
    create: jest.fn(),
    issue: jest.fn(),
    sendEmail: jest.fn(),
  },
}));

jest.mock('../../../utils/feedback', () => ({
  showToast: {
    success: jest.fn(),
    error: jest.fn(),
    warning: jest.fn(),
    info: jest.fn(),
  },
  confirm: jest.fn(),
  showActionSheet: jest.fn(),
}));

jest.mock('../../../hooks/useHaptic', () => ({
  triggerHaptic: jest.fn(),
}));

// ---------------------------------------------------------------------------
// Imports after mocks
// ---------------------------------------------------------------------------

import { PendingSalesSheet } from '../PendingSalesSheet';
import { usePendingSalesStore, type PendingSale } from '../../../stores/pendingSalesStore';
import { receiptApi } from '../../../api/receipts';
import { confirm, showToast } from '../../../utils/feedback';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function createQC() {
  return new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
}

function renderSheet(
  props: { visible?: boolean; onClose?: jest.Mock; companyId?: string } = {},
  qc?: QueryClient,
) {
  const {
    visible = true,
    onClose = jest.fn(),
    companyId = 'company-a',
  } = props;
  const client = qc ?? createQC();

  return render(
    <QueryClientProvider client={client}>
      <PendingSalesSheet visible={visible} onClose={onClose} companyId={companyId} />
    </QueryClientProvider>,
  );
}

function makeSale(overrides: Partial<PendingSale> = {}): PendingSale {
  return {
    id: 'sale-1',
    companyId: 'company-a',
    payload: { issueDate: '2026-04-25', currency: 'RON', lines: [] } as any,
    totalDisplay: '100,00 RON',
    itemCount: 2,
    createdAt: new Date('2026-04-25T10:00:00Z').toISOString(),
    attempts: 1,
    status: 'queued',
    ...overrides,
  };
}

// ---------------------------------------------------------------------------
// Suite
// ---------------------------------------------------------------------------

describe('PendingSalesSheet', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    usePendingSalesStore.setState({ sales: [], loaded: true });
  });

  // -------------------------------------------------------------------------
  // 1. Empty state when there are no sales for the company
  // -------------------------------------------------------------------------
  it('renders the empty-state layout when there are no matching sales', () => {
    renderSheet({ companyId: 'company-a' });

    // The i18n key for empty state
    expect(screen.getByText('pos.pending.empty')).toBeTruthy();
  });

  it('renders empty state when the store has sales for a different company', () => {
    usePendingSalesStore.setState({
      sales: [makeSale({ companyId: 'company-b' })],
      loaded: true,
    });

    renderSheet({ companyId: 'company-a' });

    expect(screen.getByText('pos.pending.empty')).toBeTruthy();
  });

  // -------------------------------------------------------------------------
  // 2. Renders one row per filtered sale
  // -------------------------------------------------------------------------
  it('renders a row for each sale belonging to the given companyId', () => {
    usePendingSalesStore.setState({
      sales: [
        makeSale({ id: 'sale-1', companyId: 'company-a', totalDisplay: '50,00 RON' }),
        makeSale({ id: 'sale-2', companyId: 'company-a', totalDisplay: '75,00 RON' }),
        makeSale({ id: 'sale-3', companyId: 'company-b', totalDisplay: '999,00 RON' }),
      ],
      loaded: true,
    });

    renderSheet({ companyId: 'company-a' });

    expect(screen.getByText('50,00 RON')).toBeTruthy();
    expect(screen.getByText('75,00 RON')).toBeTruthy();
    // company-b sale must not appear
    expect(screen.queryByText('999,00 RON')).toBeNull();
  });

  // -------------------------------------------------------------------------
  // 3. Status dot color for queued, syncing, failed
  //    The dot is rendered as: <View style={[styles.statusDot, { backgroundColor: statusColor }]} />
  //    The style prop arrives as an array; we extract backgroundColor from any
  //    element of the array (flat object or nested array).
  // -------------------------------------------------------------------------
  it('applies different background colors on the status dot for queued, syncing, and failed', () => {
    const { colors } = require('../../../theme/colors');

    const queuedSale = makeSale({ id: 'q', status: 'queued', totalDisplay: 'Q 10,00 RON' });
    const syncingSale = makeSale({ id: 's', companyId: 'company-a', status: 'syncing', totalDisplay: 'S 20,00 RON' });
    const failedSale = makeSale({ id: 'f', companyId: 'company-a', status: 'failed', totalDisplay: 'F 30,00 RON', failureKind: 'permanent' });

    usePendingSalesStore.setState({
      sales: [queuedSale, syncingSale, failedSale],
      loaded: true,
    });

    renderSheet({ companyId: 'company-a' });

    // Helper: recursively extract all backgroundColor values from a style value
    // (handles flat object, array of objects, etc.)
    function extractBg(style: any): string[] {
      if (!style) return [];
      if (typeof style === 'object' && !Array.isArray(style)) {
        return style.backgroundColor ? [style.backgroundColor] : [];
      }
      if (Array.isArray(style)) {
        return style.flatMap(extractBg);
      }
      return [];
    }

    const { View } = require('react-native');
    const allViews = screen.UNSAFE_getAllByType(View);

    // Collect every backgroundColor value that appears across all rendered Views
    const allBgColors = allViews.flatMap((v: any) => extractBg(v.props?.style));

    expect(allBgColors).toContain(colors.textSecondary); // queued
    expect(allBgColors).toContain(colors.warning);       // syncing
    expect(allBgColors).toContain(colors.error);         // failed
  });

  // -------------------------------------------------------------------------
  // 4. Retry now → receiptApi.create + receiptApi.issue; on success remove + toast
  // -------------------------------------------------------------------------
  it('fires receiptApi.create and receiptApi.issue on Retry, then removes the sale and shows a toast', async () => {
    const sale = makeSale({ id: 'sale-retry', status: 'queued', totalDisplay: '88,00 RON' });
    usePendingSalesStore.setState({ sales: [sale], loaded: true });

    const mockCreate = receiptApi.create as jest.Mock;
    const mockIssue = receiptApi.issue as jest.Mock;
    mockCreate.mockResolvedValue({ data: { id: 'new-receipt-id', number: 'BON-042' } });
    mockIssue.mockResolvedValue({});

    renderSheet({ companyId: 'company-a' });

    // The retry button has the i18n label "pos.pending.retryNow"
    await act(async () => {
      fireEvent.press(screen.getByText('pos.pending.retryNow'));
    });

    await waitFor(() => {
      expect(mockCreate).toHaveBeenCalledTimes(1);
      expect(mockIssue).toHaveBeenCalledTimes(1);
    });

    // After success, the sale should be removed from the store
    expect(usePendingSalesStore.getState().sales.find((s) => s.id === 'sale-retry')).toBeUndefined();

    // A success toast should have been fired
    expect(showToast.success).toHaveBeenCalled();
  });

  // -------------------------------------------------------------------------
  // 5. Discard with confirmation → confirm called; on confirm → remove(saleId)
  // -------------------------------------------------------------------------
  it('calls confirm and then removes the sale when the user confirms discard', async () => {
    const sale = makeSale({ id: 'sale-discard', status: 'queued', totalDisplay: '55,00 RON' });
    usePendingSalesStore.setState({ sales: [sale], loaded: true });

    const mockConfirm = confirm as jest.Mock;
    mockConfirm.mockResolvedValue(true);

    renderSheet({ companyId: 'company-a' });

    // Discard button renders the trash icon
    await act(async () => {
      fireEvent.press(screen.getByTestId('icon-trash-outline'));
    });

    await waitFor(() => {
      expect(mockConfirm).toHaveBeenCalledTimes(1);
    });

    // confirm called with destructive flag
    expect(mockConfirm).toHaveBeenCalledWith(
      expect.objectContaining({ destructive: true }),
    );

    // Sale should be gone from store
    expect(usePendingSalesStore.getState().sales.find((s) => s.id === 'sale-discard')).toBeUndefined();
  });

  it('does not remove the sale when the user cancels discard', async () => {
    const sale = makeSale({ id: 'sale-keep', status: 'queued', totalDisplay: '33,00 RON' });
    usePendingSalesStore.setState({ sales: [sale], loaded: true });

    const mockConfirm = confirm as jest.Mock;
    mockConfirm.mockResolvedValue(false);

    renderSheet({ companyId: 'company-a' });

    await act(async () => {
      fireEvent.press(screen.getByTestId('icon-trash-outline'));
    });

    await waitFor(() => {
      expect(mockConfirm).toHaveBeenCalledTimes(1);
    });

    // Sale must still be in store
    expect(usePendingSalesStore.getState().sales.find((s) => s.id === 'sale-keep')).toBeDefined();
  });

  // -------------------------------------------------------------------------
  // 6a. Retry hint: transient failure with lastAttemptAt=60s ago → retryIn hint
  //     nextRetryDelayMs returns 0 (window elapsed) → "pos.pending.retryingShortly"
  // -------------------------------------------------------------------------
  it('shows retrying-shortly hint for transient failure when backoff window has elapsed', () => {
    const sale = makeSale({
      id: 'sale-hint',
      status: 'failed',
      failureKind: 'transient',
      attempts: 1,
      // 60 seconds ago — the first backoff window is 30s, so delay = 0
      lastAttemptAt: new Date(Date.now() - 60_000).toISOString(),
    });
    usePendingSalesStore.setState({ sales: [sale], loaded: true });

    renderSheet({ companyId: 'company-a' });

    // nextRetryDelayMs returns 0 → describeRetry returns "pos.pending.retryingShortly"
    expect(screen.getByText('pos.pending.retryingShortly')).toBeTruthy();
  });

  // -------------------------------------------------------------------------
  // 6b. Permanent failure → "manual retry only"
  // -------------------------------------------------------------------------
  it('shows manual-retry-only hint for permanent failures', () => {
    const sale = makeSale({
      id: 'sale-perm',
      status: 'failed',
      failureKind: 'permanent',
      attempts: 3,
      lastAttemptAt: new Date(Date.now() - 5000).toISOString(),
    });
    usePendingSalesStore.setState({ sales: [sale], loaded: true });

    renderSheet({ companyId: 'company-a' });

    expect(screen.getByText('pos.pending.manualRetryOnly')).toBeTruthy();
  });

  // -------------------------------------------------------------------------
  // 7. Closes via X button → onClose called
  // -------------------------------------------------------------------------
  it('calls onClose when the X close button is pressed', () => {
    const onClose = jest.fn();
    renderSheet({ onClose });

    fireEvent.press(screen.getByTestId('icon-close'));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
