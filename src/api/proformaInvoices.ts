import client from './client';
import type { ProformaInvoice, PaginatedResponse, CreateProformaPayload, UpdateProformaPayload, Invoice } from '../types';

export interface ProformaListParams {
  page?: number;
  limit?: number;
  search?: string;
  status?: string;
  currency?: string;
  sort?: string;
  order?: 'asc' | 'desc';
}

export const proformaInvoiceApi = {
  list: (params?: ProformaListParams) =>
    client.get<PaginatedResponse<ProformaInvoice>>('/v1/proforma-invoices', { params }),

  detail: (uuid: string) =>
    client.get<ProformaInvoice>(`/v1/proforma-invoices/${uuid}`),

  create: (payload: CreateProformaPayload) =>
    client.post<ProformaInvoice>('/v1/proforma-invoices', payload),

  update: (uuid: string, payload: UpdateProformaPayload) =>
    client.put<ProformaInvoice>(`/v1/proforma-invoices/${uuid}`, payload),

  delete: (uuid: string) =>
    client.delete(`/v1/proforma-invoices/${uuid}`),

  send: (uuid: string) =>
    client.post<ProformaInvoice>(`/v1/proforma-invoices/${uuid}/send`),

  accept: (uuid: string) =>
    client.post<ProformaInvoice>(`/v1/proforma-invoices/${uuid}/accept`),

  reject: (uuid: string) =>
    client.post<ProformaInvoice>(`/v1/proforma-invoices/${uuid}/reject`),

  cancel: (uuid: string) =>
    client.post<ProformaInvoice>(`/v1/proforma-invoices/${uuid}/cancel`),

  convert: (uuid: string) =>
    client.post<Invoice>(`/v1/proforma-invoices/${uuid}/convert`),
};
