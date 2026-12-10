/**
 * Integration tests for usePendingSalesDrainer hook.
 *
 * Strategy:
 *   - renderHook from @testing-library/react-native, wrapped in a QueryClientProvider
 *   - receiptApi.create / receiptApi.issue fully mocked — no HTTP calls
 *   - NetInfo state controlled via jest.setup.js __setNetInfoState helper
 *   - Zustand store reset to known state before each test
 *   - jest.useFakeTimers() for cooldown / backoff timing assertions
 */

import React from 'react';
import { renderHook, act, waitFor } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import AsyncStorage from '@react-native-async-storage/async-storage';
import NetInfo from '@react-native-community/netinfo';

import { usePendingSalesDrainer } from '../usePendingSalesDrainer';
import { usePendingSalesStore } from '../../stores/pendingSalesStore';
import type { CreateReceiptPayload } from '../../types';

// ---------------------------------------------------------------------------
// Mock receiptApi so we don't make real HTTP calls
// ---------------------------------------------------------------------------
jest.mock('../../api/receipts', () => ({
  receiptApi: {
    create: jest.fn(),
    issue: jest.fn(),
  },
}));

// Mock feedback utilities to avoid native module chains
jest.mock('../../utils/feedback', () => ({
  showToast: {
    success: jest.fn(),
    error: jest.fn(),
    info: jest.fn(),
    warning: jest.fn(),
  },
}));

// ---------------------------------------------------------------------------
// Imports AFTER mocks are declared
// ---------------------------------------------------------------------------
import { receiptApi } from '../../api/receipts';

// ---------------------------------------------------------------------------
// Typed helpers
// ---------------------------------------------------------------------------
const mockCreate = receiptApi.create as jest.MockedFunction<typeof receiptApi.create>;
const mockIssue = receiptApi.issue as jest.MockedFunction<typeof receiptApi.issue>;
const mockNetInfo = NetInfo as any;

function makePayload(): CreateReceiptPayload {
  return { issueDate: '2026-04-25', currency: 'RON', lines: [] };
}

function makeSaleBase(id = 'sale-1', companyId = 'company-a') {
  return {
    id,
    companyId,
    payload: makePayload(),
    totalDisplay: '50.00 RON',
    itemCount: 1,
    createdAt: new Date().toISOString(),
  };
}

/** Minimal Receipt-like response returned by receiptApi.create */
function makeCreatedReceipt(id = 'receipt-uuid-1') {
  return { data: { id, number: '001' } };
}

// ---------------------------------------------------------------------------
// Test wrapper — QueryClientProvider
// ---------------------------------------------------------------------------
function makeWrapper() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  const Wrapper = ({ children }: { children: React.ReactNode }) =>
    React.createElement(QueryClientProvider, { client: queryClient }, children);
  return Wrapper;
}

// ---------------------------------------------------------------------------
// Per-test setup / teardown
// ---------------------------------------------------------------------------
beforeEach(async () => {
  jest.useFakeTimers();
  await AsyncStorage.clear();
  // Reset only the data slices — do NOT pass true (replace) as it strips action functions
  usePendingSalesStore.setState({ loaded: true, sales: [] });
  mockCreate.mockReset();
  mockIssue.mockReset();
  // Default: create resolves, issue resolves
  mockCreate.mockResolvedValue(makeCreatedReceipt() as any);
  mockIssue.mockResolvedValue({} as any);
  // Reset NetInfo to connected
  mockNetInfo.__setNetInfoState({ isConnected: true });
});

afterEach(() => {
  jest.useRealTimers();
});

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe('usePendingSalesDrainer', () => {
  it('does not call receiptApi when the queue is empty', async () => {
    const { unmount } = renderHook(() => usePendingSalesDrainer(), {
      wrapper: makeWrapper(),
    });

    // Flush all pending promises / microtasks
    await act(async () => {
      jest.runAllTimers();
    });

    expect(mockCreate).not.toHaveBeenCalled();
    unmount();
  });

  it('drains a queued sale: calls create, then issue, then removes the sale', async () => {
    usePendingSalesStore.getState().enqueue(makeSaleBase());

    const { unmount } = renderHook(() => usePendingSalesDrainer(), {
      wrapper: makeWrapper(),
    });

    await act(async () => {
      jest.runAllTimers();
      // Multiple flush passes to let async chain (create → issue → remove) complete
      await Promise.resolve();
      await Promise.resolve();
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(mockCreate).toHaveBeenCalledTimes(1);
    expect(mockIssue).toHaveBeenCalledWith('receipt-uuid-1');

    await waitFor(() => {
      expect(usePendingSalesStore.getState().sales).toHaveLength(0);
    });

    unmount();
  });

  it('does not call receiptApi when offline; flipping to online triggers drain', async () => {
    mockNetInfo.__setNetInfoState({ isConnected: false });
    usePendingSalesStore.getState().enqueue(makeSaleBase());

    const { unmount } = renderHook(() => usePendingSalesDrainer(), {
      wrapper: makeWrapper(),
    });

    await act(async () => {
      jest.runAllTimers();
      await Promise.resolve();
      await Promise.resolve();
    });

    // Still offline — no API calls
    expect(mockCreate).not.toHaveBeenCalled();

    // Come back online — the NetInfo listener should fire the drain
    await act(async () => {
      mockNetInfo.__setNetInfoState({ isConnected: true });
      jest.runAllTimers();
      await Promise.resolve();
      await Promise.resolve();
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(mockCreate).toHaveBeenCalledTimes(1);

    unmount();
  });

  it('calls markFailed with transient on a 5xx error and stops the drain loop', async () => {
    const error = Object.assign(new Error('Server Error'), {
      response: { status: 503, data: { error: 'service unavailable' } },
    });
    mockCreate.mockRejectedValue(error);

    usePendingSalesStore.getState().enqueue(makeSaleBase('s1'));
    usePendingSalesStore.getState().enqueue(makeSaleBase('s2'));

    const { unmount } = renderHook(() => usePendingSalesDrainer(), {
      wrapper: makeWrapper(),
    });

    await act(async () => {
      jest.runAllTimers();
      await Promise.resolve();
      await Promise.resolve();
      await Promise.resolve();
      await Promise.resolve();
    });

    await waitFor(() => {
      const sale = usePendingSalesStore.getState().sales.find((s) => s.id === 's1');
      expect(sale?.status).toBe('failed');
      expect(sale?.failureKind).toBe('transient');
    });

    // Loop stopped after first transient failure — s2 was not attempted
    expect(mockCreate).toHaveBeenCalledTimes(1);

    unmount();
  });

  it('calls markFailed with permanent on a 4xx error', async () => {
    const error = Object.assign(new Error('Bad Request'), {
      response: { status: 422, data: { error: 'validation failed' } },
    });
    mockCreate.mockRejectedValue(error);

    usePendingSalesStore.getState().enqueue(makeSaleBase());

    const { unmount } = renderHook(() => usePendingSalesDrainer(), {
      wrapper: makeWrapper(),
    });

    await act(async () => {
      jest.runAllTimers();
      await Promise.resolve();
      await Promise.resolve();
      await Promise.resolve();
      await Promise.resolve();
    });

    await waitFor(() => {
      const sale = usePendingSalesStore.getState().sales[0];
      expect(sale?.status).toBe('failed');
      expect(sale?.failureKind).toBe('permanent');
    });

    unmount();
  });

  it('classifies a network error (no response property) as transient', async () => {
    const networkError = new Error('Network Error');
    // Explicitly no `.response` so classifyError defaults to transient
    mockCreate.mockRejectedValue(networkError);

    usePendingSalesStore.getState().enqueue(makeSaleBase());

    const { unmount } = renderHook(() => usePendingSalesDrainer(), {
      wrapper: makeWrapper(),
    });

    await act(async () => {
      jest.runAllTimers();
      await Promise.resolve();
      await Promise.resolve();
      await Promise.resolve();
      await Promise.resolve();
    });

    await waitFor(() => {
      const sale = usePendingSalesStore.getState().sales[0];
      expect(sale?.failureKind).toBe('transient');
    });

    unmount();
  });

  it('does not retry a failed sale until the COOLDOWN_MS (30s) has elapsed', async () => {
    // First call fails with 5xx, subsequent calls succeed
    const error = Object.assign(new Error('Server Error'), {
      response: { status: 500, data: {} },
    });
    mockCreate
      .mockRejectedValueOnce(error)
      .mockResolvedValue(makeCreatedReceipt() as any);

    usePendingSalesStore.getState().enqueue(makeSaleBase());

    const { unmount } = renderHook(() => usePendingSalesDrainer(), {
      wrapper: makeWrapper(),
    });

    // First drain attempt — fails
    await act(async () => {
      jest.runAllTimers();
      await Promise.resolve();
      await Promise.resolve();
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(mockCreate).toHaveBeenCalledTimes(1);

    // The drainer schedules a wakeup via scheduleNextWakeup.
    // The COOLDOWN is the backoff delay from nextRetryDelayMs + 500ms slack.
    // After the failure the sale has attempts=1 with lastAttemptAt=now,
    // so nextRetryDelayMs ≈ 30_000ms.  Advance by 29s — should NOT retry yet.
    await act(async () => {
      jest.advanceTimersByTime(29_000);
      await Promise.resolve();
    });

    expect(mockCreate).toHaveBeenCalledTimes(1); // still just 1

    // Advance past the full backoff window (30_000ms schedule + 500ms slack)
    await act(async () => {
      jest.advanceTimersByTime(2_000); // total > 31s
      await Promise.resolve();
      await Promise.resolve();
      await Promise.resolve();
      await Promise.resolve();
    });

    await waitFor(() => {
      expect(mockCreate).toHaveBeenCalledTimes(2);
    });

    unmount();
  });

  it('triggers an immediate drain when a new sale is enqueued (store subscribe path)', async () => {
    const { unmount } = renderHook(() => usePendingSalesDrainer(), {
      wrapper: makeWrapper(),
    });

    // Drain runs on mount with empty queue — no calls yet
    await act(async () => {
      jest.runAllTimers();
      await Promise.resolve();
    });

    expect(mockCreate).not.toHaveBeenCalled();

    // Enqueue a new sale — the store subscription should trigger a drain
    await act(async () => {
      usePendingSalesStore.getState().enqueue(makeSaleBase());
      jest.runAllTimers();
      await Promise.resolve();
      await Promise.resolve();
      await Promise.resolve();
      await Promise.resolve();
    });

    await waitFor(() => {
      expect(mockCreate).toHaveBeenCalledTimes(1);
    });

    unmount();
  });

  it('does not call receiptApi after unmount even if NetInfo fires', async () => {
    const { unmount } = renderHook(() => usePendingSalesDrainer(), {
      wrapper: makeWrapper(),
    });

    await act(async () => {
      jest.runAllTimers();
      await Promise.resolve();
    });

    unmount();

    // Enqueue a sale and change NetInfo state AFTER unmount
    usePendingSalesStore.setState({
      sales: [{ ...makeSaleBase(), attempts: 0, status: 'queued' as const }],
      loaded: true,
    });

    await act(async () => {
      mockNetInfo.__setNetInfoState({ isConnected: false });
      mockNetInfo.__setNetInfoState({ isConnected: true });
      jest.runAllTimers();
      await Promise.resolve();
      await Promise.resolve();
    });

    // Listeners were cleaned up on unmount — no API calls should occur
    expect(mockCreate).not.toHaveBeenCalled();
  });
});
