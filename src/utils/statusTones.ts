import type { StatusTone } from '../components/ui/StatusPill';

/** Tones for SPV documents, dosare, tax returns, vehicle expiries and fiscal deadlines. */

/** SPV document severity and dosar action severity. */
export function severityTone(severity: string): StatusTone {
  switch (severity) {
    case 'critical': return 'error';
    case 'high': return 'warning';
    case 'low': return 'neutral';
    default: return 'info';
  }
}

export function declarationTone(status: string): StatusTone {
  switch (status) {
    case 'accepted': return 'success';
    case 'rejected':
    case 'error': return 'error';
    case 'queued':
    case 'submitted':
    case 'processing': return 'warning';
    case 'validated': return 'info';
    default: return 'neutral';
  }
}

export function dosarStatusTone(status: string): StatusTone {
  if (status === 'attention') return 'warning';
  if (status === 'closed') return 'neutral';
  return 'success';
}

/** Days to a dosar deadline: error from tomorrow back, warning inside two weeks. */
export function deadlineDaysTone(days: number | null): StatusTone {
  if (days === null) return 'neutral';
  if (days <= 1) return 'error';
  if (days <= 14) return 'warning';
  return 'neutral';
}

export function expiryTone(status: string): StatusTone {
  if (status === 'expired') return 'error';
  if (status === 'due') return 'warning';
  if (status === 'renewed') return 'neutral';
  return 'success';
}

/** Fiscal deadline: overdue is error, filed is success, due inside a week is warning. */
export function fiscalDeadlineTone(status: string, daysLeft: number): StatusTone {
  if (status === 'overdue') return 'error';
  if (status === 'filed') return 'success';
  return daysLeft <= 7 ? 'warning' : 'neutral';
}

/** Payment state of a dosar billing invoice. */
export function paymentStateTone(state: string): StatusTone {
  if (state === 'paid') return 'success';
  if (state === 'overdue') return 'error';
  if (state === 'partial') return 'warning';
  return 'neutral';
}
