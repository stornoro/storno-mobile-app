import client from './client';
import type { DocumentSeries } from '../types';

export const documentSeriesApi = {
  list: () =>
    client.get<{ data: DocumentSeries[] }>('/v1/document-series'),

  create: (data: { prefix: string; type: string; currentNumber?: number }) =>
    client.post<DocumentSeries>('/v1/document-series', data),

  update: (uuid: string, data: Partial<DocumentSeries>) =>
    client.patch<DocumentSeries>(`/v1/document-series/${uuid}`, data),

  delete: (uuid: string) =>
    client.delete(`/v1/document-series/${uuid}`),
};
