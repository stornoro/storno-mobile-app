import client from './client';

export const deviceApi = {
  register: (token: string, platform: string) =>
    client.post<{ status: string }>('/v1/devices', { token, platform }),

  unregister: (token: string) =>
    client.delete<{ status: string }>('/v1/devices', { data: { token } }),
};
