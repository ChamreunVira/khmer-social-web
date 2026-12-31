import { api } from '../lib/axios';
import type { ApiResponse } from '../types/api';
import type {
  NotificationItem,
  NotificationPage,
  PushSubscriptionPayload,
} from '../types/notification';

export const notificationService = {
  getNotifications: async (page = 0, size = 20): Promise<ApiResponse<NotificationPage>> =>
    (await api.get('/notifications', { params: { page, size } })) as unknown as ApiResponse<NotificationPage>,

  getUnreadCount: async (): Promise<ApiResponse<{ unreadCount: number }>> =>
    (await api.get('/notifications/unread-count')) as unknown as ApiResponse<{ unreadCount: number }>,

  markAsRead: async (id: number): Promise<ApiResponse<NotificationItem>> =>
    (await api.patch(`/notifications/${id}/read`)) as unknown as ApiResponse<NotificationItem>,

  markAllAsRead: async (): Promise<ApiResponse<number>> =>
    (await api.patch('/notifications/read-all')) as unknown as ApiResponse<number>,

  subscribePush: async (payload: PushSubscriptionPayload): Promise<ApiResponse<void>> =>
    (await api.post('/notifications/push/subscribe', payload)) as unknown as ApiResponse<void>,

  unsubscribePush: async (endpoint: string): Promise<ApiResponse<void>> =>
    (await api.delete('/notifications/push/unsubscribe', { data: { endpoint } })) as unknown as ApiResponse<void>,
};
