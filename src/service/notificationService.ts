import { apiDelete, apiGet, apiPatch, apiPost } from '../lib/axios';
import type { ApiResponse } from '../types/api';
import type {
  NotificationItem,
  NotificationPage,
  PushSubscriptionPayload,
} from '../types/notification';

export const notificationService = {
  getNotifications: (page = 0, size = 20): Promise<ApiResponse<NotificationPage>> =>
    apiGet<ApiResponse<NotificationPage>>('/notifications', { params: { page, size } }),

  getUnreadCount: (): Promise<ApiResponse<{ unreadCount: number }>> =>
    apiGet<ApiResponse<{ unreadCount: number }>>('/notifications/unread-count'),

  markAsRead: (id: number): Promise<ApiResponse<NotificationItem>> =>
    apiPatch<ApiResponse<NotificationItem>>(`/notifications/${id}/read`),

  markAllAsRead: (): Promise<ApiResponse<number>> =>
    apiPatch<ApiResponse<number>>('/notifications/read-all'),

  subscribePush: (payload: PushSubscriptionPayload): Promise<ApiResponse<void>> =>
    apiPost<ApiResponse<void>>('/notifications/push/subscribe', payload),

  unsubscribePush: (endpoint: string): Promise<ApiResponse<void>> =>
    apiDelete<ApiResponse<void>>('/notifications/push/unsubscribe', { data: { endpoint } }),
};
