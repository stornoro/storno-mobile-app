import client from './client';
import type { Supplier, SupplierDetailResponse, PaginatedResponse } from '../types';

export const supplierApi = {
  list: (params?: { page?: number; limit?: number; search?: string }) =>
    client.get<PaginatedResponse<Supplier>>('/v1/suppliers', { params }),

  detail: (uuid: string, params?: { page?: number; limit?: number }) =>
    client.get<SupplierDetailResponse>(`/v1/suppliers/${uuid}`, { params }),

  create: (payload: Record<string, any>) =>
    client.post<{ supplier: Supplier }>('/v1/suppliers', payload),

  update: (uuid: string, payload: Record<string, any>) =>
    client.patch<{ supplier: Supplier }>(`/v1/suppliers/${uuid}`, payload),

  remove: (uuid: string) =>
    client.delete(`/v1/suppliers/${uuid}`),
};
