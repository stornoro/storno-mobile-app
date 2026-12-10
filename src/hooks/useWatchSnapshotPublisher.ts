import { useEffect, useRef } from 'react'

import {
  publishSnapshot,
  type WatchSnapshot,
} from '../lib/watch-sync'

/**
 * Publishes a watch snapshot whenever its value changes.
 * Call from the dashboard with already-shaped data — this hook just compares
 * and forwards. iPhone build only; on Android / web it's a no-op.
 */
export function useWatchSnapshotPublisher(snapshot: WatchSnapshot | null) {
  const lastJsonRef = useRef<string | null>(null)

  useEffect(() => {
    if (!snapshot) return
    const json = JSON.stringify(snapshot)
    if (json === lastJsonRef.current) return
    lastJsonRef.current = json

    void publishSnapshot(snapshot)
  }, [snapshot])
}
