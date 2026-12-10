import client from './client';
import type { DeclarationListResponse, TaxDeclaration } from '../types';

/** Read-only on the phone: declarations are created, validated and filed from the web app or MCP. */
export const declarationApi = {
  list: (params?: { page?: number; limit?: number; type?: string; status?: string; year?: number }) =>
    client.get<DeclarationListResponse>('/v1/declarations', { params }),

  detail: (uuid: string) =>
    client.get<TaxDeclaration>(`/v1/declarations/${uuid}`),
};
