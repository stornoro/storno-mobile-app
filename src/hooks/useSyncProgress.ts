import { useCallback, useEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useCompanyStore } from '../stores/companyStore';
import { useCentrifugo } from './useCentrifugo';
import type { SyncProgress, SyncStats } from '../types';

const THROTTLE_MS = 400;

export function useSyncProgress() {
  const queryClient = useQueryClient();
  const companyId = useCompanyStore((s) => s.selectedCompanyId);
  const { subscribe } = useCentrifugo();

  const [syncing, setSyncing] = useState(false);
  const [progress, setProgress] = useState<SyncProgress | null>(null);
  const [result, setResult] = useState<SyncStats | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Refs to throttle progress updates and avoid excessive re-renders
  const latestProgress = useRef<SyncProgress | null>(null);
  const throttleTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const flushProgress = useCallback(() => {
    throttleTimer.current = null;
    if (latestProgress.current) {
      setProgress({ ...latestProgress.current });
    }
  }, []);

  useEffect(() => {
    if (!companyId) return;

    const channel = `invoices:company_${companyId}`;

    const off = subscribe(channel, (data: any) => {
      if (!data.type?.startsWith('sync.')) return;

      switch (data.type) {
        case 'sync.started':
          latestProgress.current = { processed: 0, total: data.total };
          setSyncing(true);
          setProgress({ processed: 0, total: data.total });
          setResult(null);
          setError(null);
          break;

        case 'sync.progress':
          // Store latest value, but only push to state on a throttle
          latestProgress.current = { processed: data.processed, total: data.total, stats: data.stats };
          if (!throttleTimer.current) {
            throttleTimer.current = setTimeout(flushProgress, THROTTLE_MS);
          }
          break;

        case 'sync.completed':
          // Clear throttle and show final state immediately
          if (throttleTimer.current) {
            clearTimeout(throttleTimer.current);
            throttleTimer.current = null;
          }
          latestProgress.current = null;
          setSyncing(false);
          setProgress(null);
          setResult(data.stats);
          queryClient.invalidateQueries({ queryKey: ['syncStatus'] });
          queryClient.invalidateQueries({ queryKey: ['invoices'] });
          queryClient.invalidateQueries({ queryKey: ['dashboard'] });
          queryClient.invalidateQueries({ queryKey: ['syncLog'] });
          queryClient.invalidateQueries({ queryKey: ['rejectedInvoices'] });
          break;

        case 'sync.error':
          if (throttleTimer.current) {
            clearTimeout(throttleTimer.current);
            throttleTimer.current = null;
          }
          latestProgress.current = null;
          setSyncing(false);
          setProgress(null);
          setError(data.error || data.errors?.[0] || 'Eroare sincronizare');
          queryClient.invalidateQueries({ queryKey: ['syncStatus'] });
          break;
      }
    });

    return () => {
      off();
      if (throttleTimer.current) {
        clearTimeout(throttleTimer.current);
        throttleTimer.current = null;
      }
    };
  }, [companyId]);

  return { syncing, progress, result, error, clearResult: () => setResult(null), clearError: () => setError(null) };
}
