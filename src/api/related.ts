import client from './client';
import type { RelatedResponse, RelatedType } from '../types';

/** Everything in the company connected to one record (see /api-reference/related/overview). */
export const relatedApi = {
  get: (type: RelatedType, id: string) => client.get<RelatedResponse>(`/v1/related/${type}/${id}`),
};
