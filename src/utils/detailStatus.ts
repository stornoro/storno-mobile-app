import type { StatusTone } from '../components/ui/StatusPill';
import type { TextColor } from '../components/ui/ThemedText';

/** Tone of a status on the detail screens, one table per document type. */
const INVOICE: Record<string, StatusTone> = {
  draft: 'neutral',
  synced: 'info',
  issued: 'info',
  sent_to_provider: 'warning',
  validated: 'success',
  rejected: 'error',
  cancelled: 'neutral',
  paid: 'success',
  partially_paid: 'warning',
  overdue: 'error',
  converted: 'info',
  refund: 'warning',
  refunded: 'warning',
};

const PROFORMA: Record<string, StatusTone> = {
  draft: 'neutral',
  sent: 'info',
  accepted: 'success',
  rejected: 'error',
  converted: 'info',
  cancelled: 'neutral',
  expired: 'warning',
};

const DELIVERY_NOTE: Record<string, StatusTone> = {
  draft: 'neutral',
  issued: 'info',
  converted: 'info',
  cancelled: 'neutral',
};

const RECEIPT: Record<string, StatusTone> = {
  draft: 'neutral',
  issued: 'info',
  invoiced: 'info',
  cancelled: 'neutral',
};

export function invoiceTone(status: string): StatusTone {
  return INVOICE[status] ?? 'neutral';
}
export function proformaTone(status: string): StatusTone {
  return PROFORMA[status] ?? 'neutral';
}
export function deliveryNoteTone(status: string): StatusTone {
  return DELIVERY_NOTE[status] ?? 'neutral';
}
export function receiptTone(status: string): StatusTone {
  return RECEIPT[status] ?? 'neutral';
}

/** Coloured status text for rows and key-value lines. */
export function toneTextColor(tone: StatusTone): TextColor {
  switch (tone) {
    case 'success': return 'success';
    case 'warning': return 'warning';
    case 'error': return 'error';
    case 'info': return 'primary';
    default: return 'secondary';
  }
}

/** Solid colour for a tone, for dots and icons. */
export function toneColor(
  colors: { success: string; warning: string; error: string; info: string; textTertiary: string },
  tone: StatusTone,
): string {
  switch (tone) {
    case 'success': return colors.success;
    case 'warning': return colors.warning;
    case 'error': return colors.error;
    case 'info': return colors.info;
    default: return colors.textTertiary;
  }
}
