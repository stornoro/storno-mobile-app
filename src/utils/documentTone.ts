import type { TextColor } from '../components/ui/ThemedText';
import i18n from '../i18n';
import { DocumentStatus, ProformaStatus, DeliveryNoteStatus, ReceiptStatus } from '../types/enums';

/** Tone of the coloured status text under a list amount, one map per document type. */

export function invoiceStatusTone(status: string): TextColor {
  switch (status) {
    case DocumentStatus.VALIDATED:
    case DocumentStatus.SYNCED:
    case DocumentStatus.PAID:
      return 'success';
    case DocumentStatus.ISSUED:
    case DocumentStatus.SENT_TO_PROVIDER:
    case DocumentStatus.CONVERTED:
      return 'primary';
    case DocumentStatus.DRAFT:
    case DocumentStatus.PARTIALLY_PAID:
    case DocumentStatus.REFUND:
    case DocumentStatus.REFUNDED:
      return 'warning';
    case DocumentStatus.REJECTED:
    case DocumentStatus.OVERDUE:
      return 'error';
    default:
      return 'secondary';
  }
}

export function proformaStatusTone(status: string): TextColor {
  switch (status) {
    case ProformaStatus.SENT:
      return 'primary';
    case ProformaStatus.ACCEPTED:
      return 'success';
    case ProformaStatus.DRAFT:
    case ProformaStatus.EXPIRED:
      return 'warning';
    case ProformaStatus.REJECTED:
      return 'error';
    default:
      return 'secondary';
  }
}

export function deliveryNoteStatusTone(status: string): TextColor {
  switch (status) {
    case DeliveryNoteStatus.ISSUED:
      return 'primary';
    case DeliveryNoteStatus.DRAFT:
      return 'warning';
    default:
      return 'secondary';
  }
}

export function receiptStatusTone(status: string): TextColor {
  switch (status) {
    case ReceiptStatus.ISSUED:
      return 'success';
    case ReceiptStatus.DRAFT:
      return 'warning';
    default:
      return 'secondary';
  }
}

/** Whole days an unpaid document is past its due date, or 0 when it is not overdue. */
export function daysOverdue(dueDate: string | null | undefined, now: Date = new Date()): number {
  if (!dueDate) return 0;
  const due = new Date(dueDate);
  if (isNaN(due.getTime())) return 0;
  const diff = Math.floor((now.getTime() - due.getTime()) / 86_400_000);
  return diff > 0 ? diff : 0;
}

/**
 * Payment method label for receipts and payments. Receipts store cash, card, mixed,
 * meal_ticket and other, but a receipt issued from an invoice payment carries the
 * payment's method (bank_transfer, cheque, stripe, transfer), so both label sets are tried.
 */
export function paymentMethodLabel(
  t: (key: string, options?: Record<string, unknown>) => string,
  exists: (key: string) => boolean,
  method: string,
): string {
  const normalized = method === 'transfer' ? 'bank_transfer' : method;
  for (const key of [`receipts.paymentMethods.${normalized}`, `invoices.paymentMethods.${normalized}`]) {
    if (exists(key)) return t(key);
  }
  const words = normalized.replace(/_/g, ' ');
  return words.charAt(0).toUpperCase() + words.slice(1);
}

export interface DateGroup {
  key: string;
  label: string | null;
}

/** Month bucket for a list group label, for example "decembrie 2026". */
export function monthGroup(dateStr: string | null | undefined): DateGroup {
  if (!dateStr) return { key: 'none', label: null };
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return { key: 'none', label: null };
  return {
    key: `${d.getFullYear()}-${d.getMonth()}`,
    label: d.toLocaleDateString(i18n.language?.startsWith('ro') ? 'ro-RO' : 'en-GB', { month: 'long', year: 'numeric' }),
  };
}

/** Amount without a currency suffix, for list rows where the list is already one currency. */
export function formatAmount(amount: string | number | null | undefined): string {
  const num = typeof amount === 'string' ? parseFloat(amount) : (amount ?? 0);
  return (isNaN(num) ? 0 : num).toLocaleString('ro-RO', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}
