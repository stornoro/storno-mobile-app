import client from './client';
import type { Client, ClientDetailResponse, ClientStatement, PaginatedResponse } from '../types';

export const clientApi = {
  list: (params?: { page?: number; limit?: number; search?: string }) =>
    client.get<PaginatedResponse<Client>>('/v1/clients', { params }),

  detail: (uuid: string, params?: { page?: number; limit?: number }) =>
    client.get<ClientDetailResponse>(`/v1/clients/${uuid}`, { params }),

  create: (payload: Record<string, any>) =>
    client.post<{ client: Client; existing?: boolean }>('/v1/clients', payload),

  createFromRegistry: (cui: string, name: string) =>
    client.post<{ client: Client; existing?: boolean; anafValidated?: boolean }>('/v1/clients/from-registry', { cui, name }),

  anafLookup: (cui: string) =>
    client.get<{ data: Record<string, any> }>('/v1/clients/anaf-lookup', { params: { cui } }),

  viesLookup: (vatCode: string) =>
    client.get<{ data: { valid: boolean; name: string | null; address: string | null } }>('/v1/clients/vies-lookup', { params: { vatCode } }),

  update: (uuid: string, payload: Record<string, any>) =>
    client.patch<{ client: Client }>(`/v1/clients/${uuid}`, payload),

  syncInvoices: (uuid: string) =>
    client.post<{ invoicesUpdated: number }>(`/v1/clients/${uuid}/sync-invoices`),

  remove: (uuid: string) =>
    client.delete(`/v1/clients/${uuid}`),

  /** Unpaid invoices with aging bands, as of today unless asOf is given. */
  statement: (uuid: string, params?: { asOf?: string }) =>
    client.get<ClientStatement>(`/v1/clients/${uuid}/statement`, { params }),

  /** E-mails the statement (PDF attached) to the client's address, or to `to`. */
  emailStatement: (uuid: string, payload?: { to?: string; message?: string; asOf?: string }) =>
    client.post<{ id: string; to: string }>(`/v1/clients/${uuid}/statement/email`, payload ?? {}),
};
