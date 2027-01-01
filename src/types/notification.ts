export type NotificationType = 'FRIEND_POST' | 'FRIEND_REQUEST' | 'FRIEND_ACCEPTED' | 'CHAT_MESSAGE';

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
}
