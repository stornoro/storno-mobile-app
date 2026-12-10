import client from './client';
import type { RecurringInvoice, PaginatedResponse, CreateRecurringInvoicePayload, UpdateRecurringInvoicePayload } from '../types';

export interface RecurringInvoiceListParams {
  page?: number;
  limit?: number;
  search?: string;
  isActive?: boolean;
  frequency?: string;
}

export const recurringInvoiceApi = {
  list: (params?: RecurringInvoiceListParams) =>
    client.get<PaginatedResponse<RecurringInvoice>>('/v1/recurring-invoices', { params }),

  detail: (uuid: string) =>
    client.get<RecurringInvoice>(`/v1/recurring-invoices/${uuid}`),

  create: (payload: CreateRecurringInvoicePayload) =>
    client.post<RecurringInvoice>('/v1/recurring-invoices', payload),

  update: (uuid: string, payload: UpdateRecurringInvoicePayload) =>
    client.put<RecurringInvoice>(`/v1/recurring-invoices/${uuid}`, payload),

  delete: (uuid: string) =>
    client.delete(`/v1/recurring-invoices/${uuid}`),

  toggle: (uuid: string) =>
    client.post<RecurringInvoice>(`/v1/recurring-invoices/${uuid}/toggle`),

  issueNow: (uuid: string) =>
    client.post<{ invoiceId: string; invoiceNumber: string }>(`/v1/recurring-invoices/${uuid}/issue-now`),
};
