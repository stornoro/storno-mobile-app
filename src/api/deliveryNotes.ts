import client from './client';
import type { DeliveryNote, PaginatedResponse, CreateDeliveryNotePayload, UpdateDeliveryNotePayload, Invoice } from '../types';

export interface DeliveryNoteListParams {
  page?: number;
  limit?: number;
  search?: string;
  status?: string;
  currency?: string;
  sort?: string;
  order?: 'asc' | 'desc';
}

export const deliveryNoteApi = {
  list: (params?: DeliveryNoteListParams) =>
    client.get<PaginatedResponse<DeliveryNote>>('/v1/delivery-notes', { params }),

  detail: (uuid: string) =>
    client.get<DeliveryNote>(`/v1/delivery-notes/${uuid}`),

  create: (payload: CreateDeliveryNotePayload) =>
    client.post<{ deliveryNote: DeliveryNote }>('/v1/delivery-notes', payload),

  update: (uuid: string, payload: UpdateDeliveryNotePayload) =>
    client.put<{ deliveryNote: DeliveryNote }>(`/v1/delivery-notes/${uuid}`, payload),

  delete: (uuid: string) =>
    client.delete(`/v1/delivery-notes/${uuid}`),

  issue: (uuid: string) =>
    client.post<DeliveryNote>(`/v1/delivery-notes/${uuid}/issue`),

  cancel: (uuid: string) =>
    client.post<DeliveryNote>(`/v1/delivery-notes/${uuid}/cancel`),

  restore: (uuid: string) =>
    client.post<DeliveryNote>(`/v1/delivery-notes/${uuid}/restore`),

  convert: (uuid: string) =>
    client.post<Invoice>(`/v1/delivery-notes/${uuid}/convert`),

  storno: (uuid: string) =>
    client.post<DeliveryNote>(`/v1/delivery-notes/${uuid}/storno`),

  createFromProforma: (proformaId: string) =>
    client.post<DeliveryNote>('/v1/delivery-notes/from-proforma', { proformaId }),

  bulkConvert: (ids: string[]) =>
    client.post<any>('/v1/delivery-notes/bulk-convert', { ids }),

  sendEmail: (uuid: string, params: { to: string; subject?: string; body?: string; cc?: string[]; bcc?: string[] }) =>
    client.post(`/v1/delivery-notes/${uuid}/email`, params),

  fetchEmailDefaults: (uuid: string) =>
    client.get<{ to?: string; subject?: string; body?: string }>(`/v1/delivery-notes/${uuid}/email-defaults`),

  fetchEmailLogs: (uuid: string) =>
    client.get<any[]>(`/v1/delivery-notes/${uuid}/emails`),

  submitETransport: (uuid: string) =>
    client.post<DeliveryNote>(`/v1/delivery-notes/${uuid}/submit-etransport`),
};
