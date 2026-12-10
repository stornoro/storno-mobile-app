import { useEffect, useRef } from 'react';
import NetInfo from '@react-native-community/netinfo';
import { useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';

import {
  usePendingSalesStore,
  nextRetryDelayMs,
  type FailureKind,
  type PendingSale,
} from '../stores/pendingSalesStore';
import { receiptApi } from '../api/receipts';
import { showToast } from '../utils/feedback';

/**
 * 4xx → permanent (we'll keep getting the same error). Anything else (network
 * error with no `response`, 5xx, timeouts) is treated as transient and eligible
 * for the backoff-driven auto-retry path.
 */
function classifyError(err: unknown): FailureKind {
  const status = (err as { response?: { status?: number } })?.response?.status;
  if (typeof status === 'number' && status >= 400 && status < 500) {
    return 'permanent';
  }
  return 'transient';
}

function pickSalesToTry(now: number = Date.now()): PendingSale[] {
  const all = usePendingSalesStore.getState().sales;
  const eligible: PendingSale[] = [];
  for (const sale of all) {
    if (sale.status === 'queued') {
      eligible.push(sale);
      continue;
    }
    if (sale.status === 'failed' && sale.failureKind === 'transient') {
      if (nextRetryDelayMs(sale, now) === 0) eligible.push(sale);
    }
  }
  return eligible;
}

function nextWakeupDelayMs(now: number = Date.now()): number {
  const all = usePendingSalesStore.getState().sales;
  let best = Infinity;
  for (const sale of all) {
    if (sale.status === 'failed' && sale.failureKind === 'transient') {
      const d = nextRetryDelayMs(sale, now);
      if (d < best) best = d;
    }
  }
  return best;
}

/**
 * Drains the offline sale queue when network is available.
 * Mount once at the app root (inside AuthGuard) so it runs across tabs.
 */
export function usePendingSalesDrainer() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const draining = useRef(false);
  const wakeupTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    let isMounted = true;

    function clearWakeup() {
      if (wakeupTimeout.current) {
        clearTimeout(wakeupTimeout.current);
        wakeupTimeout.current = null;
      }
    }

    function scheduleNextWakeup() {
      clearWakeup();
      const delay = nextWakeupDelayMs();
      if (!isFinite(delay)) return;
      // +500ms slack so we don't fire exactly at the boundary
      wakeupTimeout.current = setTimeout(() => {
        wakeupTimeout.current = null;
        void drain();
      }, delay + 500);
    }

    async function drain() {
      if (draining.current) return;
      const state = usePendingSalesStore.getState();
      if (!state.loaded || state.sales.length === 0) return;

      const net = await NetInfo.fetch();
      if (!net.isConnected) {
        scheduleNextWakeup();
        return;
      }

      draining.current = true;
      try {
        const eligible = pickSalesToTry();
        for (const sale of eligible) {
          if (!isMounted) break;
          usePendingSalesStore.getState().markSyncing(sale.id);
          try {
            const created = (await receiptApi.create(sale.payload)).data;
            try {
              await receiptApi.issue(created.id);
            } catch {
              // Issue failed — receipt exists as draft, that's acceptable
            }
            usePendingSalesStore.getState().remove(sale.id);
            showToast.success(t('pos.pending.retried'), `#${created.number}`);
            queryClient.invalidateQueries({ queryKey: ['receipts'] });
          } catch (err: any) {
            const message = err?.response?.data?.error ?? err?.message ?? t('error.generic');
            const kind = classifyError(err);
            usePendingSalesStore.getState().markFailed(sale.id, String(message), kind);
            // On a transient failure stop the loop so we don't hammer a struggling
            // server; the next-wakeup schedule will retry this same sale later.
            if (kind === 'transient') break;
            // Permanent failures are user-fix-only; keep draining other queued sales.
          }
        }
      } finally {
        draining.current = false;
        scheduleNextWakeup();
      }
    }

    void drain();

    const unsubscribe = NetInfo.addEventListener((state) => {
      if (state.isConnected) void drain();
    });

    const unsubStore = usePendingSalesStore.subscribe((s, prev) => {
      if (s.sales.length > prev.sales.length) void drain();
    });

    return () => {
      isMounted = false;
      unsubscribe();
      unsubStore();
      clearWakeup();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}
