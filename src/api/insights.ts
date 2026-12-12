import client from './client';
import type { ClientInsights, SupplierInsights } from '../types';

export const insightsApi = {
  client: (uuid: string) =>
    client.get<ClientInsights>(`/v1/clients/${uuid}/insights`).then((r) => r.data),

  supplier: (uuid: string) =>
    client.get<SupplierInsights>(`/v1/suppliers/${uuid}/insights`).then((r) => r.data),
};
