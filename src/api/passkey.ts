import client from './client';
import type { Passkey } from '../types';

export const passkeyApi = {
  registerOptions: () =>
    client.post('/v1/passkey/register/options'),

  register: (credential: Record<string, unknown>, name: string) =>
    client.post('/v1/passkey/register', { credential, name }),

  list: () =>
    client.get<Passkey[]>('/v1/me/passkeys'),

  remove: (id: string) =>
    client.delete(`/v1/me/passkeys/${id}`),
};
