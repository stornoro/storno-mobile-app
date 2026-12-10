import client from './client';
import type { Receipt, PaginatedResponse, CreateReceiptPayload, UpdateReceiptPayload } from '../types';

export interface ReceiptListParams {
  page?: number;
  limit?: number;
  search?: string;
  status?: string;
  currency?: string;
  sort?: string;
  order?: 'asc' | 'desc';
}

export const receiptApi = {
  list: (params?: ReceiptListParams) =>
    client.get<PaginatedResponse<Receipt>>('/v1/receipts', { params }),

  detail: (uuid: string) =>
    client.get<Receipt>(`/v1/receipts/${uuid}`),

  create: (payload: CreateReceiptPayload) =>
    client.post<Receipt>('/v1/receipts', payload),

  update: (uuid: string, payload: UpdateReceiptPayload) =>
    client.put<Receipt>(`/v1/receipts/${uuid}`, payload),

  delete: (uuid: string) =>
    client.delete(`/v1/receipts/${uuid}`),

  issue: (uuid: string) =>
    client.post<Receipt>(`/v1/receipts/${uuid}/issue`),

  cancel: (uuid: string) =>
    client.post<Receipt>(`/v1/receipts/${uuid}/cancel`),

  restore: (uuid: string) =>
    client.post<Receipt>(`/v1/receipts/${uuid}/restore`),

  convert: (uuid: string) =>
    client.post<any>(`/v1/receipts/${uuid}/convert`),

  refund: (
    uuid: string,
    payload?: { lineSelections?: Array<{ sourceLineId: string; quantity: string }> },
  ) =>
    client.post<Receipt>(`/v1/receipts/${uuid}/refund`, payload ?? {}),

  sendEmail: (uuid: string, params: { to: string; subject?: string; body?: string; cc?: string[]; bcc?: string[] }) =>
    client.post(`/v1/receipts/${uuid}/email`, params),

  fetchEmailDefaults: (uuid: string) =>
    client.get<{ to?: string; subject?: string; body?: string }>(`/v1/receipts/${uuid}/email-defaults`),

  fetchEmailLogs: (uuid: string) =>
    client.get<any[]>(`/v1/receipts/${uuid}/emails`),
};
