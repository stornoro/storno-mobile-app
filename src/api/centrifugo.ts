import client from './client';

export const centrifugoApi = {
  connectionToken: () =>
    client.post<{ token: string }>('/v1/centrifugo/connection-token'),

  subscriptionToken: (channel: string) =>
    client.post<{ token: string }>('/v1/centrifugo/subscription-token', { channel }),
};
