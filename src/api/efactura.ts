import client from './client';
import type { EFacturaMessage, PaginatedResponse } from '../types';

export const efacturaApi = {
  messages: (params?: { page?: number; limit?: number; messageType?: string; status?: string }) =>
    client.get<PaginatedResponse<EFacturaMessage>>('/v1/efactura-messages', { params }),
};
