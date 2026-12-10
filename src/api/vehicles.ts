import client from './client';
import type { ExpiryItem, ExpiryRow, Vehicle, VehicleDetail, VehicleListResponse } from '../types';

/** Parc auto: vehicles with their expiry items (RCA, ITP, rovinietă …) and company-level expiries. */
export const vehiclesApi = {
  list: (params?: { active?: 0 | 1; search?: string }) =>
    client.get<VehicleListResponse>('/v1/vehicles', { params }),
  get: (uuid: string) => client.get<VehicleDetail>(`/v1/vehicles/${uuid}`),
  addExpiry: (uuid: string, data: Record<string, unknown>) =>
    client.post<ExpiryItem>(`/v1/vehicles/${uuid}/expiries`, data),
};

export const expiriesApi = {
  /** Open items expiring within `days` days (expired ones included) as flat rows, plus counts. */
  upcoming: (days = 60) =>
    client.get<{ data: ExpiryRow[]; counts: { total: number; expired: number; due: number; ok: number }; days: number }>('/v1/expiries/upcoming', { params: { days } }),
  list: (params?: { kind?: string; vehicleId?: string; companyLevel?: 0 | 1; includeClosed?: 0 | 1 }) =>
    client.get<{ data: ExpiryItem[]; counts: { total: number; expired: number; due: number; ok: number }; total: number }>('/v1/expiries', { params }),
  create: (data: Record<string, unknown>) => client.post<ExpiryItem>('/v1/expiries', data),
  /** The next item is created (same kind, vehicle, provider); the old one is closed and kept as history. */
  renew: (uuid: string, data: { expiresAt?: string; validFrom?: string; number?: string; provider?: string }) =>
    client.post<{ item: ExpiryItem; previous: ExpiryItem }>(`/v1/expiries/${uuid}/renew`, data),
  delete: (uuid: string) => client.delete(`/v1/expiries/${uuid}`),
};
