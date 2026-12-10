export enum InvoiceDirection {
  INCOMING = 'incoming',
  OUTGOING = 'outgoing',
}

export enum DocumentStatus {
  DRAFT = 'draft',
  SYNCED = 'synced',
  ISSUED = 'issued',
  SENT_TO_PROVIDER = 'sent_to_provider',
  VALIDATED = 'validated',
  REJECTED = 'rejected',
  CANCELLED = 'cancelled',
  PAID = 'paid',
  PARTIALLY_PAID = 'partially_paid',
  OVERDUE = 'overdue',
  CONVERTED = 'converted',
  REFUND = 'refund',
  REFUNDED = 'refunded',
}

export enum DocumentType {
  INVOICE = 'invoice',
  CREDIT_NOTE = 'credit_note',
}

export const DocumentStatusColor: Record<DocumentStatus, string> = {
  [DocumentStatus.DRAFT]: '#9ca3af',
  [DocumentStatus.SYNCED]: '#60a5fa',
  [DocumentStatus.ISSUED]: '#3b82f6',
  [DocumentStatus.SENT_TO_PROVIDER]: '#f59e0b',
  [DocumentStatus.VALIDATED]: '#22c55e',
  [DocumentStatus.REJECTED]: '#ef4444',
  [DocumentStatus.CANCELLED]: '#6b7280',
  [DocumentStatus.PAID]: '#16a34a',
  [DocumentStatus.PARTIALLY_PAID]: '#eab308',
  [DocumentStatus.OVERDUE]: '#dc2626',
  [DocumentStatus.CONVERTED]: '#8b5cf6',
  [DocumentStatus.REFUND]: '#f59e0b',
  [DocumentStatus.REFUNDED]: '#f59e0b',
}

export const InvoiceDirectionColor: Record<InvoiceDirection, string> = {
  [InvoiceDirection.INCOMING]: '#3b82f6',
  [InvoiceDirection.OUTGOING]: '#22c55e',
}

export enum ProformaStatus {
  DRAFT = 'draft',
  SENT = 'sent',
  ACCEPTED = 'accepted',
  REJECTED = 'rejected',
  CONVERTED = 'converted',
  CANCELLED = 'cancelled',
  EXPIRED = 'expired',
}

export const ProformaStatusColor: Record<ProformaStatus, string> = {
  [ProformaStatus.DRAFT]: '#9ca3af',
  [ProformaStatus.SENT]: '#3b82f6',
  [ProformaStatus.ACCEPTED]: '#22c55e',
  [ProformaStatus.REJECTED]: '#ef4444',
  [ProformaStatus.CONVERTED]: '#8b5cf6',
  [ProformaStatus.CANCELLED]: '#6b7280',
  [ProformaStatus.EXPIRED]: '#f59e0b',
}

export enum DeliveryNoteStatus {
  DRAFT = 'draft',
  ISSUED = 'issued',
  CONVERTED = 'converted',
  CANCELLED = 'cancelled',
}

export const DeliveryNoteStatusColor: Record<DeliveryNoteStatus, string> = {
  [DeliveryNoteStatus.DRAFT]: '#9ca3af',
  [DeliveryNoteStatus.ISSUED]: '#3b82f6',
  [DeliveryNoteStatus.CONVERTED]: '#8b5cf6',
  [DeliveryNoteStatus.CANCELLED]: '#6b7280',
}

export enum ReceiptStatus {
  DRAFT = 'draft',
  ISSUED = 'issued',
  INVOICED = 'invoiced',
  CANCELLED = 'cancelled',
}

export const ReceiptStatusColor: Record<ReceiptStatus, string> = {
  [ReceiptStatus.DRAFT]: '#9ca3af',
  [ReceiptStatus.ISSUED]: '#3b82f6',
  [ReceiptStatus.INVOICED]: '#8b5cf6',
  [ReceiptStatus.CANCELLED]: '#6b7280',
}

export enum EInvoiceSubmissionStatus {
  PENDING = 'pending',
  SUBMITTED = 'submitted',
  ACCEPTED = 'accepted',
  REJECTED = 'rejected',
  ERROR = 'error',
}

export const EInvoiceSubmissionStatusColor: Record<EInvoiceSubmissionStatus, string> = {
  [EInvoiceSubmissionStatus.PENDING]: 'gray',
  [EInvoiceSubmissionStatus.SUBMITTED]: 'blue',
  [EInvoiceSubmissionStatus.ACCEPTED]: 'green',
  [EInvoiceSubmissionStatus.REJECTED]: 'red',
  [EInvoiceSubmissionStatus.ERROR]: 'red',
}
