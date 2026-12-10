import client from './client';
import type { Notification, PaginatedResponse } from '../types';

export const notificationApi = {
  list: (params?: { page?: number; limit?: number }) =>
    client.get<PaginatedResponse<Notification>>('/v1/notifications', { params }),

  markRead: (id: string) =>
    client.patch(`/v1/notifications/${id}/read`),

  markAllRead: () =>
    client.post('/v1/notifications/read-all'),

  unreadCount: () =>
    client.get<{ count: number }>('/v1/notifications/unread-count'),

  getPreferences: () =>
    client.get<{ data: Array<{ eventType: string; emailEnabled: boolean; inAppEnabled: boolean; pushEnabled: boolean }> }>('/v1/notification-preferences'),

  updatePreferences: (data: { preferences: Array<{ eventType: string; emailEnabled?: boolean; inAppEnabled?: boolean; pushEnabled?: boolean }> }) =>
    client.put<{ data: Array<{ eventType: string; emailEnabled: boolean; inAppEnabled: boolean; pushEnabled: boolean }> }>('/v1/notification-preferences', data),
};
