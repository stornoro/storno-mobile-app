import React, { useCallback, useEffect, useRef, useState } from 'react';
import { RefreshControl, type RefreshControlProps } from 'react-native';

const MIN_VISIBLE_MS = 500;
const MAX_VISIBLE_MS = 15000;

type Props = Omit<RefreshControlProps, 'refreshing' | 'onRefresh'> & {
  /** Whether the data behind the list is still loading. Only read after a pull. */
  refreshing?: boolean;
  onRefresh?: () => unknown;
};

/**
 * RefreshControl whose spinner follows the user's pull, never a background refetch.
 *
 * `isRefetching` from react-query also turns true on focus refetches and realtime
 * invalidations. Feeding it straight into RefreshControl makes iOS open the spinner
 * with no gesture, and a quick true/false flip leaves the list pushed down with a
 * frozen spinner above it.
 */
export function PullRefreshControl({ refreshing = false, onRefresh, ...rest }: Props) {
  const [phase, setPhase] = useState<'idle' | 'waiting' | 'settled'>('idle');
  const mounted = useRef(true);
  const cap = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => {
    mounted.current = false;
    if (cap.current) clearTimeout(cap.current);
  }, []);

  const handleRefresh = useCallback(() => {
    setPhase('waiting');
    if (cap.current) clearTimeout(cap.current);
    cap.current = setTimeout(() => mounted.current && setPhase('idle'), MAX_VISIBLE_MS);

    let work: unknown;
    try {
      work = onRefresh?.();
    } catch {
      work = undefined;
    }
    const minVisible = new Promise((resolve) => setTimeout(resolve, MIN_VISIBLE_MS));
    Promise.allSettled([work, minVisible]).then(() => {
      if (mounted.current) setPhase((p) => (p === 'waiting' ? 'settled' : p));
    });
  }, [onRefresh]);

  // The pull is over once its own work is done and the caller reports no loading.
  useEffect(() => {
    if (phase === 'settled' && !refreshing) {
      if (cap.current) clearTimeout(cap.current);
      setPhase('idle');
    }
  }, [phase, refreshing]);

  return <RefreshControl {...rest} refreshing={phase !== 'idle'} onRefresh={handleRefresh} />;
}
