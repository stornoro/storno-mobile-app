import { useQuery } from '@tanstack/react-query';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { productApi } from '../api/products';
import type { PaginatedResponse, Product } from '../types';

const CACHE_KEY_PREFIX = 'pos_products_cache_';
const CACHE_TTL_MS = 7 * 24 * 60 * 60 * 1000;

interface CachedSnapshot {
  savedAt: number;
  data: PaginatedResponse<Product>;
}

function cacheKey(companyId: string): string {
  return `${CACHE_KEY_PREFIX}${companyId}`;
}

async function readCache(companyId: string): Promise<PaginatedResponse<Product> | null> {
  try {
    const raw = await AsyncStorage.getItem(cacheKey(companyId));
    if (!raw) return null;
    const snapshot = JSON.parse(raw) as CachedSnapshot;
    if (Date.now() - snapshot.savedAt > CACHE_TTL_MS) return null;
    return snapshot.data;
  } catch {
    return null;
  }
}

async function writeCache(companyId: string, data: PaginatedResponse<Product>): Promise<void> {
  try {
    await AsyncStorage.setItem(
      cacheKey(companyId),
      JSON.stringify({ savedAt: Date.now(), data } satisfies CachedSnapshot),
    );
  } catch {
    // best-effort
  }
}

interface UseOfflineProductsOptions {
  companyId: string | null;
  search: string;
  pageSize: number;
}

interface OfflineProductsResult {
  data?: PaginatedResponse<Product>;
  isLoading: boolean;
  isOfflineCache: boolean;
}

/**
 * Product list with on-disk fallback. The unsearched first page is mirrored to
 * AsyncStorage on every successful fetch; if the next fetch fails (offline,
 * server down) we serve that snapshot so the cashier can still ring up sales
 * from the catalog they last saw online. Searched queries are not cached.
 */
export function useOfflineProducts({
  companyId,
  search,
  pageSize,
}: UseOfflineProductsOptions): OfflineProductsResult {
  const isCacheable = !search;

  const query = useQuery({
    queryKey: ['pos-products', companyId, search],
    queryFn: async () => {
      try {
        const fresh = await productApi
          .list({ page: 1, limit: pageSize, search: search || undefined })
          .then((r) => r.data);
        if (isCacheable && companyId) {
          void writeCache(companyId, fresh);
        }
        return { data: fresh, fromCache: false };
      } catch (err) {
        if (isCacheable && companyId) {
          const cached = await readCache(companyId);
          if (cached) return { data: cached, fromCache: true };
        }
        throw err;
      }
    },
    enabled: !!companyId,
    staleTime: 30_000,
    networkMode: 'offlineFirst',
  });

  return {
    data: query.data?.data,
    isLoading: query.isLoading,
    isOfflineCache: query.data?.fromCache === true,
  };
}
