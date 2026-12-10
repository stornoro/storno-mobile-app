import client from './client';
import type { OAuth2Client, OAuth2ClientWithSecret, ApiKeyScope } from '../types';

export const oauth2ClientApi = {
  list: () =>
    client.get<{ data: OAuth2Client[] }>('/v1/oauth2/clients'),

  get: (uuid: string) =>
    client.get<{ data: OAuth2Client }>(`/v1/oauth2/clients/${uuid}`),

  create: (data: {
    name: string;
    clientType?: 'confidential' | 'public';
    redirectUris: string[];
    scopes: string[];
    description?: string | null;
    websiteUrl?: string | null;
    logoUrl?: string | null;
  }) =>
    client.post<OAuth2ClientWithSecret>('/v1/oauth2/clients', data),

  update: (uuid: string, data: {
    name?: string;
    description?: string | null;
    redirectUris?: string[];
    scopes?: string[];
    isActive?: boolean;
    websiteUrl?: string | null;
    logoUrl?: string | null;
  }) =>
    client.patch<{ data: OAuth2Client }>(`/v1/oauth2/clients/${uuid}`, data),

  revoke: (uuid: string) =>
    client.delete(`/v1/oauth2/clients/${uuid}`),

  rotateSecret: (uuid: string) =>
    client.post<OAuth2ClientWithSecret>(`/v1/oauth2/clients/${uuid}/rotate-secret`),

  getScopes: () =>
    client.get<{ scopes: ApiKeyScope[] }>('/v1/api-tokens/scopes'),
};
