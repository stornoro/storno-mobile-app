import client from './client';
import type { PaginatedResponse, SpvDocument, SpvDocumentStats } from '../types';

export interface SpvDocumentListParams {
  page?: number;
  limit?: number;
  category?: string;
  severity?: string;
  unread?: 1;
  search?: string;
}

export const spvApi = {
  list: (params?: SpvDocumentListParams) =>
    client.get<PaginatedResponse<SpvDocument>>('/v1/spv/documents', { params }),
  stats: () => client.get<SpvDocumentStats>('/v1/spv/documents/stats'),
  get: (uuid: string) => client.get<SpvDocument>(`/v1/spv/documents/${uuid}`),
  markRead: (uuid: string) => client.patch<SpvDocument>(`/v1/spv/documents/${uuid}/read`, {}),
  markAllRead: () => client.post<{ updated: number }>('/v1/spv/documents/read-all', {}),
};
