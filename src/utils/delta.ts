export interface DeltaResult {
  value: number | null
  direction: 'up' | 'down' | 'flat'
}

/**
 * Compute a period-over-period percentage delta.
 *
 * Returns `{ value: null }` when the previous value is zero (division by zero)
 * or when `previous` is null/undefined (no comparison period available).
 */
export function computeDelta(
  current: number | string,
  previous: number | string | undefined | null,
): DeltaResult {
  if (previous === null || previous === undefined) {
    return { value: null, direction: 'flat' }
  }

  const cur = typeof current === 'string' ? parseFloat(current) : current
  const prev = typeof previous === 'string' ? parseFloat(previous) : previous

  if (!isFinite(cur) || !isFinite(prev)) {
    return { value: null, direction: 'flat' }
  }

  if (prev === 0) {
    return { value: null, direction: 'flat' }
  }

  const pct = ((cur - prev) / Math.abs(prev)) * 100

  const direction: DeltaResult['direction'] =
    pct > 0 ? 'up' : pct < 0 ? 'down' : 'flat'

  return { value: pct, direction }
}
