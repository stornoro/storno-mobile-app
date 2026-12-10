import client from './client';
import type { Product, PaginatedResponse, NcCode, CpvCode } from '../types';

export interface CreateProductPayload {
  name: string;
  code?: string;
  description?: string;
  unitOfMeasure: string;
  defaultPrice: string;
  currency: string;
  vatRate: string;
  vatCategoryCode?: string;
  isService: boolean;
  usage?: string;
  ncCode?: string | null;
  cpvCode?: string | null;
  categoryId?: string | null;
}

export interface ProductUsage {
  invoices: number;
  proformaInvoices: number;
  recurringInvoices: number;
  total: number;
}

export const productApi = {
  list: (params?: { page?: number; limit?: number; search?: string }) =>
    client.get<PaginatedResponse<Product>>('/v1/products', { params }),

  detail: (uuid: string) =>
    client.get<Product>(`/v1/products/${uuid}`),

  create: (data: CreateProductPayload) =>
    client.post<Product>('/v1/products', data),

  usage: (uuid: string) =>
    client.get<ProductUsage>(`/v1/products/${uuid}/usage`),

  delete: (uuid: string) =>
    client.delete(`/v1/products/${uuid}`),

  searchNcCodes: (search: string, limit = 30) =>
    client.get<NcCode[]>('/v1/nc-codes', { params: { search, limit } }),

  searchCpvCodes: (search: string, limit = 30) =>
    client.get<CpvCode[]>('/v1/cpv-codes', { params: { search, limit } }),
};
