import { create } from 'zustand';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { CreateReceiptPayload } from '../types';

const STORAGE_KEY = 'pos_pending_sales_v1';

export type PendingSaleStatus = 'queued' | 'syncing' | 'failed';

/**
 * Whether a failure can be safely retried automatically:
 *   - 'transient': network error / HTTP 5xx / timeout — server may be temporarily
 *     unhealthy. Drainer will re-attempt with exponential backoff.
 *   - 'permanent': HTTP 4xx — request is wrong (validation, permission, gone).
 *     Drainer leaves it alone; only a manual retry from the UI will try again.
 */
export type FailureKind = 'transient' | 'permanent';

/** Cap on automatic retry attempts before a transient failure is reclassified
 *  as permanent (so we stop pestering a backend that keeps replying with 5xx). */
export const MAX_AUTO_ATTEMPTS = 10;

/** Exponential backoff schedule keyed by attempt count, capped at 1 hour. */
export const BACKOFF_SCHEDULE_MS = [30_000, 60_000, 5 * 60_000, 30 * 60_000, 60 * 60_000];

export interface PendingSale {
  id: string;
  companyId: string;
  payload: CreateReceiptPayload;
  totalDisplay: string;
  itemCount: number;
  createdAt: string;
  attempts: number;
  status: PendingSaleStatus;
  lastError?: string;
  lastAttemptAt?: string;
  failureKind?: FailureKind;
}

/** ms until the sale is eligible for the next auto-retry; 0 = ready now. */
export function nextRetryDelayMs(sale: PendingSale, now: number = Date.now()): number {
  if (sale.status !== 'failed' || sale.failureKind !== 'transient') return Infinity;
  if (sale.attempts >= MAX_AUTO_ATTEMPTS) return Infinity;
  if (!sale.lastAttemptAt) return 0;
  const idx = Math.min(sale.attempts - 1, BACKOFF_SCHEDULE_MS.length - 1);
  const window = BACKOFF_SCHEDULE_MS[Math.max(0, idx)];
  const elapsed = now - new Date(sale.lastAttemptAt).getTime();
  return Math.max(0, window - elapsed);
}

interface PendingSalesState {
  loaded: boolean;
  sales: PendingSale[];
  load: () => Promise<void>;
  enqueue: (sale: Omit<PendingSale, 'attempts' | 'status'>) => void;
  markSyncing: (id: string) => void;
  markFailed: (id: string, error: string, kind: FailureKind) => void;
  remove: (id: string) => void;
  forCompany: (companyId: string) => PendingSale[];
}

async function persist(sales: PendingSale[]): Promise<void> {
  try {
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(sales));
  } catch {
    // best-effort
  }
}

export const usePendingSalesStore = create<PendingSalesState>((set, get) => ({
  loaded: false,
  sales: [],

  load: async () => {
    try {
      const raw = await AsyncStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as PendingSale[];
        // Reset any "syncing" state from previous session — they're not actually in flight
        const reset = parsed.map((s) => (s.status === 'syncing' ? { ...s, status: 'queued' as const } : s));
        set({ sales: reset, loaded: true });
        return;
      }
    } catch {
      // ignore
    }
    set({ loaded: true });
  },

  enqueue: (sale) => {
    const next: PendingSale = { ...sale, attempts: 0, status: 'queued' };
    const sales = [...get().sales, next];
    set({ sales });
    void persist(sales);
  },

  markSyncing: (id) => {
    const now = new Date().toISOString();
    const sales = get().sales.map((s) =>
      s.id === id
        ? {
            ...s,
            status: 'syncing' as const,
            attempts: s.attempts + 1,
            lastAttemptAt: now,
          }
        : s,
    );
    set({ sales });
    void persist(sales);
  },

  markFailed: (id, error, kind) => {
    const sales = get().sales.map((s) => {
      if (s.id !== id) return s;
      // Reclassify as permanent once we've exhausted the auto-retry budget so
      // the drainer stops trying.
      const effectiveKind: FailureKind =
        kind === 'transient' && s.attempts >= MAX_AUTO_ATTEMPTS ? 'permanent' : kind;
      return {
        ...s,
        status: 'failed' as const,
        lastError: error,
        failureKind: effectiveKind,
      };
    });
    set({ sales });
    void persist(sales);
  },

  remove: (id) => {
    const sales = get().sales.filter((s) => s.id !== id);
    set({ sales });
    void persist(sales);
  },

  forCompany: (companyId) => get().sales.filter((s) => s.companyId === companyId),
}));
