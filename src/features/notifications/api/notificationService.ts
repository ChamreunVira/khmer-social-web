import { apiDelete, apiGet, apiPatch, apiPost, apiPut } from '../../../lib/axios';
import type { ApiResponse } from '../../../types/api';
import type {
  DeviceTokenPayload,
  NotificationItem,
  NotificationPage,
  NotificationPreference,
  PushPublicKeyInfo,
  PushSubscriptionPayload,
  UpdateNotificationPreferencesPayload,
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

  getPushPublicKey: (): Promise<ApiResponse<PushPublicKeyInfo>> =>
    apiGet<ApiResponse<PushPublicKeyInfo>>('/notifications/push/public-key'),

  registerDeviceToken: (payload: DeviceTokenPayload): Promise<ApiResponse<void>> =>
    apiPost<ApiResponse<void>>('/notifications/device-tokens', payload),

  unregisterDeviceToken: (token: string): Promise<ApiResponse<void>> =>
    apiDelete<ApiResponse<void>>('/notifications/device-tokens', { data: { token } }),

  getPreferences: (): Promise<ApiResponse<NotificationPreference[]>> =>
    apiGet<ApiResponse<NotificationPreference[]>>('/notification-preferences'),

  updatePreferences: (
    preferences: NotificationPreference[],
  ): Promise<ApiResponse<NotificationPreference[]>> =>
    apiPut<ApiResponse<NotificationPreference[]>>('/notification-preferences', {
      preferences,
    } satisfies UpdateNotificationPreferencesPayload),
};
