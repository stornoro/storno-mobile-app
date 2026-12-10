/**
 * Integration tests for useOfflineProducts.
 *
 * Verifies:
 *   - Network-success path writes to AsyncStorage cache
 *   - Search queries are never cached
 *   - Network failure with a fresh cache returns cached data (isOfflineCache=true)
 *   - Network failure without a cache propagates as an error
 *   - Network failure with a stale cache (>7 days) propagates as an error
 *   - Network failure with a non-empty search bypasses the cache
 *   - enabled=false when companyId is null
 */

import React from 'react';
import { renderHook, waitFor } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import AsyncStorage from '@react-native-async-storage/async-storage';

import { useOfflineProducts } from '../useOfflineProducts';

// ---------------------------------------------------------------------------
// Mock productApi — must be declared before the module under test is imported
// ---------------------------------------------------------------------------
jest.mock('../../api/products', () => ({
  productApi: { list: jest.fn() },
}));

import { productApi } from '../../api/products';

const mockList = productApi.list as jest.MockedFunction<typeof productApi.list>;

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Minimal PaginatedResponse<Product> that satisfies the type */
function makePage(items: { id: string; name: string }[] = []) {
  return {
    data: items,
    total: items.length,
    page: 1,
    limit: 50,
  };
}

/** Axios-like response wrapper — the hook does `.then(r => r.data)` */
function axiosResponse<T>(data: T) {
  return Promise.resolve({ data });
}

const COMPANY_ID = 'company-abc';
const CACHE_KEY = `pos_products_cache_${COMPANY_ID}`;
const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

/** Build a fresh wrapper with an isolated QueryClient so cache does not bleed between tests */
function makeWrapper() {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const Wrapper = ({ children }: { children: React.ReactNode }) =>
    React.createElement(QueryClientProvider, { client: qc }, children);
  return Wrapper;
}

// ---------------------------------------------------------------------------
// Test suite
// ---------------------------------------------------------------------------

beforeEach(async () => {
  await AsyncStorage.clear();
  mockList.mockReset();
});

describe('useOfflineProducts', () => {
  // ── 1. Network success, no search ────────────────────────────────────────

  it('returns fresh data and writes cache when network succeeds with empty search', async () => {
    const page = makePage([{ id: '1', name: 'Cafea' }]);
    mockList.mockReturnValue(axiosResponse(page) as any);

    const { result } = renderHook(
      () => useOfflineProducts({ companyId: COMPANY_ID, search: '', pageSize: 50 }),
      { wrapper: makeWrapper() },
    );

    await waitFor(() => expect(result.current.isLoading).toBe(false));

    // API called with correct params (search: undefined when empty string)
    expect(mockList).toHaveBeenCalledWith({ page: 1, limit: 50, search: undefined });

    // Data returned
    expect(result.current.data).toEqual(page);

    // Not from cache
    expect(result.current.isOfflineCache).toBe(false);

    // Cache was written to AsyncStorage
    const raw = await AsyncStorage.getItem(CACHE_KEY);
    expect(raw).not.toBeNull();
    const snapshot = JSON.parse(raw!);
    expect(snapshot.data).toEqual(page);
    expect(typeof snapshot.savedAt).toBe('number');
  });

  // ── 2. Network success with search — no cache write ───────────────────────

  it('does NOT write to cache when search is non-empty', async () => {
    const page = makePage([{ id: '2', name: 'Espresso' }]);
    mockList.mockReturnValue(axiosResponse(page) as any);

    const { result } = renderHook(
      () => useOfflineProducts({ companyId: COMPANY_ID, search: 'esp', pageSize: 50 }),
      { wrapper: makeWrapper() },
    );

    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(result.current.data).toEqual(page);

    // Cache must remain empty
    const raw = await AsyncStorage.getItem(CACHE_KEY);
    expect(raw).toBeNull();
  });

  // ── 3. Network failure with fresh cache → offline fallback ────────────────

  it('returns cached data with isOfflineCache=true when network fails and cache is fresh', async () => {
    const cachedPage = makePage([{ id: '3', name: 'Lapte' }]);

    // Pre-seed a fresh cache snapshot (savedAt = now)
    await AsyncStorage.setItem(
      CACHE_KEY,
      JSON.stringify({ savedAt: Date.now(), data: cachedPage }),
    );

    mockList.mockReturnValue(Promise.reject(new Error('Network Error')) as any);

    const { result } = renderHook(
      () => useOfflineProducts({ companyId: COMPANY_ID, search: '', pageSize: 50 }),
      { wrapper: makeWrapper() },
    );

    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(result.current.data).toEqual(cachedPage);
    expect(result.current.isOfflineCache).toBe(true);
  });

  // ── 4. Network failure without cache → error propagates ───────────────────

  it('surfaces an error (isLoading stays false, data undefined) when network fails and there is no cache', async () => {
    mockList.mockReturnValue(Promise.reject(new Error('Network Error')) as any);

    const { result } = renderHook(
      () => useOfflineProducts({ companyId: COMPANY_ID, search: '', pageSize: 50 }),
      { wrapper: makeWrapper() },
    );

    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(result.current.data).toBeUndefined();
    expect(result.current.isOfflineCache).toBe(false);
  });

  // ── 5. Network failure with stale cache (>7 days) → error propagates ──────

  it('treats a cache older than 7 days as missing and propagates the error', async () => {
    const stalePage = makePage([{ id: '5', name: 'Vin vechi' }]);
    const staleTimestamp = Date.now() - (SEVEN_DAYS_MS + 1000); // 7 days + 1 second

    await AsyncStorage.setItem(
      CACHE_KEY,
      JSON.stringify({ savedAt: staleTimestamp, data: stalePage }),
    );

    mockList.mockReturnValue(Promise.reject(new Error('Network Error')) as any);

    const { result } = renderHook(
      () => useOfflineProducts({ companyId: COMPANY_ID, search: '', pageSize: 50 }),
      { wrapper: makeWrapper() },
    );

    await waitFor(() => expect(result.current.isLoading).toBe(false));

    // Stale cache must not be served
    expect(result.current.data).toBeUndefined();
    expect(result.current.isOfflineCache).toBe(false);
  });

  // ── 6. Network failure with non-empty search — cache bypassed ─────────────

  it('bypasses the cache entirely when search is non-empty and network fails', async () => {
    const cachedPage = makePage([{ id: '6', name: 'Suc' }]);

    // Even if a fresh cache exists, it must not be served for search queries
    await AsyncStorage.setItem(
      CACHE_KEY,
      JSON.stringify({ savedAt: Date.now(), data: cachedPage }),
    );

    mockList.mockReturnValue(Promise.reject(new Error('Network Error')) as any);

    const { result } = renderHook(
      () => useOfflineProducts({ companyId: COMPANY_ID, search: 'suc', pageSize: 50 }),
      { wrapper: makeWrapper() },
    );

    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(result.current.data).toBeUndefined();
    expect(result.current.isOfflineCache).toBe(false);
  });

  // ── 7. Disabled when companyId is null ────────────────────────────────────

  it('does not call productApi.list when companyId is null', async () => {
    const { result } = renderHook(
      () => useOfflineProducts({ companyId: null, search: '', pageSize: 50 }),
      { wrapper: makeWrapper() },
    );

    // Give the query time to settle if it were going to run
    // isLoading is false immediately because the query is disabled
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(mockList).not.toHaveBeenCalled();
    expect(result.current.data).toBeUndefined();
  });
});
