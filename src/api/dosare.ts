import client from './client';
import type { Dosar, DosarActions, DosarBilling, DosarCounts, DosarDetail, DosarStats } from '../types';

export const dosareApi = {
  list: (params?: { type?: string; status?: string; clientId?: string }) =>
    client.get<{ data: Dosar[]; counts: Record<string, DosarCounts>; total: number }>('/v1/dosare', { params }),
  actions: () => client.get<DosarActions>('/v1/dosare/actions'),
  stats: () => client.get<DosarStats>('/v1/dosare/stats'),
  get: (uuid: string) => client.get<DosarDetail>(`/v1/dosare/${uuid}`),
  billing: (uuid: string) => client.get<DosarBilling>(`/v1/dosare/${uuid}/billing`),
};
