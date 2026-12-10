/**
 * Unit tests for pendingSalesStore — pure functions and store actions.
 *
 * Isolation rules:
 *   - AsyncStorage.clear() in beforeEach (via the official mock)
 *   - Store state fully reset via usePendingSalesStore.setState(initial, true)
 *   - jest.useFakeTimers() for any timing-sensitive assertions
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  usePendingSalesStore,
  nextRetryDelayMs,
  MAX_AUTO_ATTEMPTS,
  BACKOFF_SCHEDULE_MS,
  type PendingSale,
} from '../pendingSalesStore';
import type { CreateReceiptPayload } from '../../types';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const STORAGE_KEY = 'pos_pending_sales_v1';

function makePayload(): CreateReceiptPayload {
  return {
    issueDate: '2026-04-25',
    currency: 'RON',
    lines: [],
  };
}

function makeSale(overrides: Partial<PendingSale> = {}): PendingSale {
  return {
    id: 'sale-1',
    companyId: 'company-a',
    payload: makePayload(),
    totalDisplay: '100.00 RON',
    itemCount: 2,
    createdAt: new Date().toISOString(),
    attempts: 0,
    status: 'queued',
    ...overrides,
  };
}

beforeEach(async () => {
  await AsyncStorage.clear();
  // Reset only the data slices — do NOT pass `true` (replace) because that
  // would strip the action functions out of the Zustand store.
  usePendingSalesStore.setState({ loaded: false, sales: [] });
});

// ---------------------------------------------------------------------------
// nextRetryDelayMs — pure function tests
// ---------------------------------------------------------------------------

describe('nextRetryDelayMs', () => {
  it('returns Infinity for a queued sale', () => {
    const sale = makeSale({ status: 'queued' });
    expect(nextRetryDelayMs(sale)).toBe(Infinity);
  });

  it('returns Infinity for a syncing sale', () => {
    const sale = makeSale({ status: 'syncing' });
    expect(nextRetryDelayMs(sale)).toBe(Infinity);
  });

  it('returns Infinity for a permanent failure', () => {
    const sale = makeSale({
      status: 'failed',
      failureKind: 'permanent',
      attempts: 1,
      lastAttemptAt: new Date(Date.now() - 1000).toISOString(),
    });
    expect(nextRetryDelayMs(sale)).toBe(Infinity);
  });

  it('returns Infinity when attempts >= MAX_AUTO_ATTEMPTS (even if transient)', () => {
    const sale = makeSale({
      status: 'failed',
      failureKind: 'transient',
      attempts: MAX_AUTO_ATTEMPTS,
      lastAttemptAt: new Date(Date.now() - 999_999).toISOString(),
    });
    expect(nextRetryDelayMs(sale)).toBe(Infinity);
  });

  it('returns 0 when lastAttemptAt is undefined on a transient-failed sale', () => {
    const sale = makeSale({
      status: 'failed',
      failureKind: 'transient',
      attempts: 1,
      lastAttemptAt: undefined,
    });
    expect(nextRetryDelayMs(sale)).toBe(0);
  });

  it('returns 0 when the full backoff window has already elapsed', () => {
    // attempts=1 → schedule index 0 → 30_000ms; elapsed >> 30_000ms → delay = 0
    const sale = makeSale({
      status: 'failed',
      failureKind: 'transient',
      attempts: 1,
      lastAttemptAt: new Date(Date.now() - 60_000).toISOString(), // 60s ago
    });
    expect(nextRetryDelayMs(sale)).toBe(0);
  });

  it('returns remaining ms when the backoff window has not yet elapsed', () => {
    const now = Date.now();
    const elapsed = 10_000; // 10s ago
    const sale = makeSale({
      status: 'failed',
      failureKind: 'transient',
      attempts: 1,
      lastAttemptAt: new Date(now - elapsed).toISOString(),
    });
    // schedule[0] = 30_000ms; remaining = 30_000 - 10_000 = 20_000ms (approx)
    const result = nextRetryDelayMs(sale, now);
    expect(result).toBeGreaterThan(0);
    expect(result).toBeLessThanOrEqual(BACKOFF_SCHEDULE_MS[0]);
  });

  it('ramps through the backoff schedule as attempts grow', () => {
    const now = Date.now();
    // All have lastAttemptAt = now so elapsed=0, delay equals the schedule entry
    const delays = [1, 2, 3, 4, 5, 6].map((attempts) => {
      const sale = makeSale({
        status: 'failed',
        failureKind: 'transient',
        attempts,
        lastAttemptAt: new Date(now).toISOString(),
      });
      return nextRetryDelayMs(sale, now);
    });
    // Each delay should be >= the previous (schedule is non-decreasing)
    for (let i = 1; i < delays.length; i++) {
      expect(delays[i]).toBeGreaterThanOrEqual(delays[i - 1]);
    }
    // Attempts beyond the schedule length are capped at the last schedule entry
    expect(delays[5]).toBe(BACKOFF_SCHEDULE_MS[BACKOFF_SCHEDULE_MS.length - 1]);
  });
});

// ---------------------------------------------------------------------------
// Store action tests
// ---------------------------------------------------------------------------

describe('enqueue', () => {
  it('appends a sale with attempts=0 and status=queued', () => {
    const base = makeSale();
    const { id, companyId, payload, totalDisplay, itemCount, createdAt } = base;
    usePendingSalesStore
      .getState()
      .enqueue({ id, companyId, payload, totalDisplay, itemCount, createdAt });

    const { sales } = usePendingSalesStore.getState();
    expect(sales).toHaveLength(1);
    expect(sales[0]).toMatchObject({
      id: 'sale-1',
      attempts: 0,
      status: 'queued',
    });
  });

  it('persists the sale to AsyncStorage', async () => {
    const base = makeSale();
    const { id, companyId, payload, totalDisplay, itemCount, createdAt } = base;
    usePendingSalesStore
      .getState()
      .enqueue({ id, companyId, payload, totalDisplay, itemCount, createdAt });

    // Persist is fire-and-forget; flush microtasks
    await Promise.resolve();

    const stored = await AsyncStorage.getItem(STORAGE_KEY);
    expect(stored).not.toBeNull();
    const parsed = JSON.parse(stored!);
    expect(parsed).toHaveLength(1);
    expect(parsed[0].id).toBe('sale-1');
  });
});

describe('markSyncing', () => {
  it('increments attempts, sets lastAttemptAt to a recent ISO timestamp, and sets status=syncing', () => {
    const base = makeSale();
    usePendingSalesStore.setState({ sales: [base], loaded: true });

    const before = Date.now();
    usePendingSalesStore.getState().markSyncing('sale-1');

    const sale = usePendingSalesStore.getState().sales[0];
    expect(sale.status).toBe('syncing');
    expect(sale.attempts).toBe(1);
    expect(sale.lastAttemptAt).toBeDefined();
    const ts = new Date(sale.lastAttemptAt!).getTime();
    expect(ts).toBeGreaterThanOrEqual(before);
    expect(ts).toBeLessThanOrEqual(Date.now());
  });
});

describe('markFailed', () => {
  it('marks as failed with transient kind when attempts < MAX_AUTO_ATTEMPTS', () => {
    const base = makeSale({ status: 'syncing', attempts: 1 });
    usePendingSalesStore.setState({ sales: [base], loaded: true });

    usePendingSalesStore.getState().markFailed('sale-1', 'timeout', 'transient');

    const sale = usePendingSalesStore.getState().sales[0];
    expect(sale.status).toBe('failed');
    expect(sale.failureKind).toBe('transient');
    expect(sale.lastError).toBe('timeout');
  });

  it('reclassifies transient to permanent when attempts >= MAX_AUTO_ATTEMPTS', () => {
    const base = makeSale({ status: 'syncing', attempts: MAX_AUTO_ATTEMPTS });
    usePendingSalesStore.setState({ sales: [base], loaded: true });

    usePendingSalesStore.getState().markFailed('sale-1', '5xx storm', 'transient');

    const sale = usePendingSalesStore.getState().sales[0];
    expect(sale.status).toBe('failed');
    expect(sale.failureKind).toBe('permanent');
  });

  it('always marks permanent when kind=permanent regardless of attempt count', () => {
    const base = makeSale({ status: 'syncing', attempts: 1 });
    usePendingSalesStore.setState({ sales: [base], loaded: true });

    usePendingSalesStore.getState().markFailed('sale-1', '422 Unprocessable', 'permanent');

    const sale = usePendingSalesStore.getState().sales[0];
    expect(sale.failureKind).toBe('permanent');
  });
});

describe('remove', () => {
  it('removes the sale from the store', () => {
    const base = makeSale();
    usePendingSalesStore.setState({ sales: [base], loaded: true });

    usePendingSalesStore.getState().remove('sale-1');

    expect(usePendingSalesStore.getState().sales).toHaveLength(0);
  });

  it('persists the updated (empty) list to AsyncStorage after removal', async () => {
    const base = makeSale();
    usePendingSalesStore.setState({ sales: [base], loaded: true });

    usePendingSalesStore.getState().remove('sale-1');
    await Promise.resolve(); // flush persist microtask

    const stored = await AsyncStorage.getItem(STORAGE_KEY);
    const parsed = JSON.parse(stored!);
    expect(parsed).toHaveLength(0);
  });
});

describe('forCompany', () => {
  it('returns only sales belonging to the requested company', () => {
    const saleA = makeSale({ id: 's1', companyId: 'company-a' });
    const saleB = makeSale({ id: 's2', companyId: 'company-b' });
    usePendingSalesStore.setState({ sales: [saleA, saleB], loaded: true });

    const result = usePendingSalesStore.getState().forCompany('company-a');
    expect(result).toHaveLength(1);
    expect(result[0].id).toBe('s1');
  });

  it('two companies are fully isolated from each other', () => {
    const saleA = makeSale({ id: 'a1', companyId: 'company-a' });
    const saleB = makeSale({ id: 'b1', companyId: 'company-b' });
    usePendingSalesStore.setState({ sales: [saleA, saleB], loaded: true });

    expect(usePendingSalesStore.getState().forCompany('company-a')).toHaveLength(1);
    expect(usePendingSalesStore.getState().forCompany('company-b')).toHaveLength(1);
    expect(usePendingSalesStore.getState().forCompany('company-c')).toHaveLength(0);
  });
});

describe('load', () => {
  it('rehydrates sales from AsyncStorage and sets loaded=true', async () => {
    const sale = makeSale({ status: 'queued', attempts: 0 });
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify([sale]));

    await usePendingSalesStore.getState().load();

    const state = usePendingSalesStore.getState();
    expect(state.loaded).toBe(true);
    expect(state.sales).toHaveLength(1);
    expect(state.sales[0].id).toBe('sale-1');
  });

  it("resets any 'syncing' sale to 'queued' on load (prior session crash recovery)", async () => {
    const syncingSale = makeSale({ status: 'syncing', attempts: 2 });
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify([syncingSale]));

    await usePendingSalesStore.getState().load();

    const state = usePendingSalesStore.getState();
    expect(state.sales[0].status).toBe('queued');
    // attempts count is preserved — only status is reset
    expect(state.sales[0].attempts).toBe(2);
  });

  it('is tolerant of a corrupt AsyncStorage value — leaves store empty with loaded=true', async () => {
    await AsyncStorage.setItem(STORAGE_KEY, 'this is not valid JSON {{{{');

    await usePendingSalesStore.getState().load();

    const state = usePendingSalesStore.getState();
    expect(state.loaded).toBe(true);
    expect(state.sales).toHaveLength(0);
  });

  it('sets loaded=true even when the key is missing from AsyncStorage', async () => {
    // AsyncStorage was cleared in beforeEach — key does not exist
    await usePendingSalesStore.getState().load();

    expect(usePendingSalesStore.getState().loaded).toBe(true);
  });
});
