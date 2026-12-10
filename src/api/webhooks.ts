import client from './client';
import type { WebhookEndpoint, WebhookEvent, WebhookDelivery } from '../types';

export const webhooksApi = {
  listEvents: () =>
    client.get<{ data: WebhookEvent[] }>('/v1/webhooks/events'),

  list: () =>
    client.get<{ data: WebhookEndpoint[] }>('/v1/webhooks'),

  create: (data: { url: string; events: string[]; description?: string; isActive?: boolean }) =>
    client.post<{ data: WebhookEndpoint }>('/v1/webhooks', data),

  update: (id: string, data: Partial<{ url: string; events: string[]; description: string | null; isActive: boolean }>) =>
    client.patch<{ data: WebhookEndpoint }>(`/v1/webhooks/${id}`, data),

  delete: (id: string) =>
    client.delete(`/v1/webhooks/${id}`),

  test: (id: string) =>
    client.post<{ success: boolean; statusCode: number | null; durationMs: number | null; error: string | null }>(`/v1/webhooks/${id}/test`),

  regenerateSecret: (id: string) =>
    client.post<{ data: WebhookEndpoint; secret: string }>(`/v1/webhooks/${id}/regenerate-secret`),

  listDeliveries: (id: string, page = 1, limit = 20) =>
    client.get<{ data: WebhookDelivery[]; meta: { page: number; limit: number; total: number } }>(`/v1/webhooks/${id}/deliveries`, { params: { page, limit } }),

  getDelivery: (webhookId: string, deliveryId: string) =>
    client.get<{ data: WebhookDelivery }>(`/v1/webhooks/${webhookId}/deliveries/${deliveryId}`),
};
