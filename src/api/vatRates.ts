import client from './client';
import type { VatRate } from '../types';

export const vatRateApi = {
  list: () =>
    client.get<{ data: VatRate[] }>('/v1/vat-rates'),

  create: (data: { rate: string; label: string; categoryCode?: string; isDefault?: boolean; isActive?: boolean; position?: number }) =>
    client.post<VatRate>('/v1/vat-rates', data),

  update: (uuid: string, data: Partial<VatRate>) =>
    client.patch<VatRate>(`/v1/vat-rates/${uuid}`, data),

  delete: (uuid: string) =>
    client.delete(`/v1/vat-rates/${uuid}`),
};
