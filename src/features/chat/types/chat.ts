import type { ListingStatus } from '../../marketplace';

export type ChatConversationType = 'DIRECT' | 'MARKETPLACE' | 'GROUP';

export type ChatMessageType = 'TEXT' | 'IMAGE' | 'AUDIO' | 'VIDEO' | 'FILE';

export interface ChatParticipant {
  userId: number;
  username: string;
  nickname?: string | null;
  profile?: string | null;
  verified?: boolean;
}

export interface ChatListingSummary {
  id: number;
  title: string;
  price: number;
  currency: string;
  status: ListingStatus;
  image?: string | null;
}

export interface ChatConversation {
  id: number;
  type: ChatConversationType;
  otherParticipant: ChatParticipant | null;
  otherParticipantOnline?: boolean;
  otherParticipantLastSeenAt?: string | null;
  listing: ChatListingSummary | null;
  lastMessagePreview: string | null;
  lastMessageAt: string;
  unreadCount: number;
  muted?: boolean;
  createdAt: string;
  updatedAt?: string | null;
}

export interface ChatPresenceState {
  online: boolean;
  lastSeenAt: string | null;
}

export interface ChatPresenceEvent {
  eventType: 'PRESENCE';
  userId: number;
  online: boolean;
  lastSeenAt?: string | null;
}

export interface ChatReadReceiptEvent {
  eventType: 'READ_RECEIPT';
  conversationId: number;
  readerId: number;
  readAt: string;
  messageIds?: number[];
}

export interface ChatUnreadSyncEvent {
  eventType: 'UNREAD_SYNC';
  conversationId?: number | null;
  unreadCount: number;
}

export interface ChatConversationMuteEvent {
  eventType: 'CONVERSATION_MUTED';
  conversationId: number;
  muted: boolean;
}

export type ChatRealtimeEvent =
  | ChatPresenceEvent
  | ChatReadReceiptEvent
  | ChatUnreadSyncEvent
  | ChatConversationMuteEvent;

export interface ChatMessage {
  id: number;
  conversationId: number;
  sender: ChatParticipant;
  content: string | null;
  type: ChatMessageType;
  attachmentUrl?: string | null;
  attachmentName?: string | null;
  attachmentType?: string | null;
  attachmentSize?: number | null;
  isRead: boolean;
  readAt?: string | null;
  createdAt: string;
}

export interface ChatConversationPage {
  content: ChatConversation[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  hasNext: boolean;
  hasPrevious: boolean;
  last: boolean;
}

export interface ChatMessagePage {
  content: ChatMessage[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  hasNext: boolean;
  hasPrevious: boolean;
  last: boolean;
}

export interface OpenConversationPayload {
  recipientId?: number;
  listingId?: number;
}

export interface SendChatMessagePayload {
  content?: string;
  attachment?: File | null;
}
