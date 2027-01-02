export type NotificationType =
  | 'FRIEND_POST'
  | 'FRIEND_SHARE'
  | 'POST_LIKE'
  | 'POST_COMMENT'
  | 'COMMENT_REPLY'
  | 'MENTION'
  | 'POST_SHARE'
  | 'FRIEND_REQUEST'
  | 'FRIEND_ACCEPTED'
  | 'CHAT_MESSAGE';

export interface NotificationActor {
  userId: number;
  username: string;
  nickname?: string | null;
  profile?: string | null;
  verified?: boolean;
}

export interface NotificationItem {
  id: number;
  actor: NotificationActor;
  type: NotificationType;
  referenceId: number | null;
  title?: string | null;
  body?: string | null;
  data?: Record<string, unknown> | null;
  isRead: boolean;
  createdAt: string;
}

export interface NotificationPage {
  content: NotificationItem[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  hasNext: boolean;
  hasPrevious: boolean;
  last: boolean;
}

export interface PushSubscriptionPayload {
  endpoint: string;
  p256dh: string;
  auth: string;
  deviceName?: string;
}

export interface DeviceTokenPayload {
  token: string;
  deviceName?: string;
  browser?: string;
}

export interface NotificationPreference {
  notificationType: NotificationType;
  inAppEnabled: boolean;
  pushEnabled: boolean;
}

export interface UpdateNotificationPreferencesPayload {
  preferences: NotificationPreference[];
}

export interface PushPublicKeyInfo {
  publicKey: string | null;
  enabled: boolean;
}

export interface NotificationSyncEvent {
  type: 'READ' | 'READ_ALL';
  notificationId?: number | null;
}
