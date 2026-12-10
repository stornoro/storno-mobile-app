import client from './client';
import type { Invoice, InvoiceEvent, Payment, EmailLog, PaginatedResponse, ValidationResponse, CreateInvoicePayload, UpdateInvoicePayload } from '../types';

export interface InvoiceListParams {
  page?: number;
  limit?: number;
  search?: string;
  direction?: string;
  status?: string;
  isPaid?: boolean;
  isOverdue?: boolean;
  dateFrom?: string;
  dateTo?: string;
  currency?: string;
  sort?: string;
  order?: 'asc' | 'desc';
}

export const invoiceApi = {
  list: (params?: InvoiceListParams) =>
    client.get<PaginatedResponse<Invoice>>('/v1/invoices', { params }),

  detail: (uuid: string) =>
    client.get<Invoice>(`/v1/invoices/${uuid}`),

  downloadPdf: (uuid: string) =>
    client.get(`/v1/invoices/${uuid}/pdf`, { responseType: 'arraybuffer' }),

  downloadXml: (uuid: string) =>
    client.get(`/v1/invoices/${uuid}/xml`, { responseType: 'arraybuffer' }),

  sendEmail: (uuid: string, params: { to: string, subject?: string, body?: string, cc?: string[], bcc?: string[], templateId?: string }) =>
    client.post<EmailLog>(`/v1/invoices/${uuid}/email`, params),

  fetchEmailLogs: (uuid: string) =>
    client.get<EmailLog[]>(`/v1/invoices/${uuid}/emails`),

  fetchEmailDefaults: (uuid: string) =>
    client.get<{ to: string | null, subject: string | null, body: string | null, templateId: string | null }>(`/v1/invoices/${uuid}/email-defaults`),

  markPaid: (uuid: string, paidAt: string, paymentMethod: string) =>
    client.patch(`/v1/invoices/${uuid}/payment`, { paid: true, paidAt, paymentMethod }),

  markUnpaid: (uuid: string) =>
    client.patch(`/v1/invoices/${uuid}/payment`, { paid: false }),

  verifySignature: (uuid: string) =>
    client.post(`/v1/invoices/${uuid}/verify-signature`),

  events: (uuid: string) =>
    client.get<InvoiceEvent[]>(`/v1/invoices/${uuid}/events`),

  exportCsv: (params?: InvoiceListParams) =>
    client.get<string>('/v1/invoices/export/csv', { params, responseType: 'text' as any }),

  exportZip: (ids: string[]) =>
    client.post<{ message: string }>('/v1/invoices/export/zip', { ids }),

  validate: (uuid: string, mode: 'quick' | 'full' = 'quick') =>
    client.post<ValidationResponse>(`/v1/invoices/${uuid}/validate`, { mode }),

  issue: (uuid: string) =>
    client.post<{ status: string; number: string; efacturaDelayHours: number | null; scheduledSendAt: string | null }>(`/v1/invoices/${uuid}/issue`),

  submit: (uuid: string) =>
    client.post<{ message: string; status: string }>(`/v1/invoices/${uuid}/submit`),

  /** Turns the automatic overdue reminders on or off for one issued invoice. Returns the invoice detail. */
  setOverdueReminders: (uuid: string, enabled: boolean) =>
    client.post<Invoice>(`/v1/invoices/${uuid}/overdue-reminders`, { enabled }),

  syncClient: (uuid: string) =>
    client.post<Invoice>(`/v1/invoices/${uuid}/sync-client`),

  create: (payload: CreateInvoicePayload) =>
    client.post<{ invoice: Invoice, validation: { valid: boolean, errors: any[], warnings: string[] } }>('/v1/invoices', payload),

  update: (uuid: string, payload: UpdateInvoicePayload) =>
    client.put<{ invoice: Invoice, validation: { valid: boolean, errors: any[], warnings: string[] } }>(`/v1/invoices/${uuid}`, payload),

  delete: (uuid: string) =>
    client.delete(`/v1/invoices/${uuid}`),

  listPayments: (uuid: string) =>
    client.get<Payment[]>(`/v1/invoices/${uuid}/payments`),

  recordPayment: (uuid: string, payload: { amount: string; paymentMethod: string; paymentDate?: string; reference?: string; notes?: string }) =>
    client.post<Payment>(`/v1/invoices/${uuid}/payments`, payload),

  deletePayment: (uuid: string, paymentId: string) =>
    client.delete(`/v1/invoices/${uuid}/payments/${paymentId}`),

  /** Chitanță for a cash payment already recorded on the invoice (default receipt series, payment date) */
  issuePaymentReceipt: (uuid: string, paymentId: string, payload: { seriesId?: string; date?: string } = {}) =>
    client.post<Payment>(`/v1/invoices/${uuid}/payments/${paymentId}/receipt`, payload),

  bulkDelete: (ids: string[]) =>
    client.post<{ deleted: number; errors: { id: string; error: string }[] }>('/v1/invoices/bulk-delete', { ids }),

  bulkCancel: (ids: string[], reason?: string) =>
    client.post<{ cancelled: number; errors: { id: string; error: string }[] }>('/v1/invoices/bulk-cancel', { ids, reason }),

  bulkStorno: (ids: string[]) =>
    client.post<{ created: number; errors: { id: string; error: string }[] }>('/v1/invoices/bulk-storno', { ids }),

  bulkMarkPaid: (ids: string[], paymentMethod?: string, paidAt?: string) =>
    client.post<{ marked: number; errors: { id: string; error: string }[] }>('/v1/invoices/bulk-mark-paid', { ids, paymentMethod, paidAt }),

  bulkFinalize: (ids: string[]) =>
    client.post<{ issued: number; errors: { id: string; error: string }[] }>('/v1/invoices/bulk-finalize', { ids }),
};
