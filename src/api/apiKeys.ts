import client from './client';
import type { ApiKey, ApiKeyScope } from '../types';

export const apiKeyApi = {
  list: () =>
    client.get<{ data: ApiKey[] }>('/v1/api-tokens'),

  create: (data: { name: string; scopes: string[]; expiresAt?: string | null }) =>
    client.post<ApiKey>('/v1/api-tokens', data),

  update: (uuid: string, data: { name?: string; scopes?: string[] }) =>
    client.patch<ApiKey>(`/v1/api-tokens/${uuid}`, data),

  revoke: (uuid: string) =>
    client.delete(`/v1/api-tokens/${uuid}`),

  rotate: (uuid: string) =>
    client.post<ApiKey>(`/v1/api-tokens/${uuid}/rotate`),

  getScopes: () =>
    client.get<{ scopes: ApiKeyScope[] }>('/v1/api-tokens/scopes'),
};
