import client from './client';
import type { AnafStatus, AnafToken, AnafTokenLink, AnafTokenLinkStatus } from '../types';

export const anafApi = {
  status: () =>
    client.get<AnafStatus>('/v1/anaf/status'),

  listTokens: () =>
    client.get<{ data: AnafToken[] }>('/v1/anaf/tokens'),

  saveToken: (data: { token: string; label?: string; companyId?: string }) =>
    client.post<{ status: string; message: string; data: AnafToken }>('/v1/anaf/tokens', data),

  deleteToken: (id: string) =>
    client.delete(`/v1/anaf/tokens/${id}`),

  validateCif: (tokenId: string, cif: number) =>
    client.post(`/v1/anaf/tokens/${tokenId}/validate-cif`, { cif }),

  createLink: () =>
    client.post<AnafTokenLink>('/v1/anaf/token-links'),

  checkLink: (linkToken: string) =>
    client.get<AnafTokenLinkStatus>(`/v1/anaf/token-links/${linkToken}`),
};
