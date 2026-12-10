import client from './client';
import type { SyncStatus, SyncLogEntry } from '../types';

export const syncApi = {
  status: () =>
    client.get<SyncStatus>('/v1/sync/status'),

  trigger: () =>
    client.post('/v1/sync/trigger'),

  log: (params?: { limit?: number; offset?: number }) =>
    client.get<{ entries: SyncLogEntry[]; total: number }>('/v1/sync/log', { params }),
};
