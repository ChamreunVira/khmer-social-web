import { apiDelete, apiGet, apiPatch, apiPost, apiPut } from '../../../lib/axios';
import type { ApiResponse } from '../../../types/api';
import type {
  ChatConversation,
  ChatConversationPage,
  ChatMessage,
  ChatMessagePage,
  OpenConversationPayload,
  SendChatMessagePayload,
} from '../types/chat';

const buildMessageBody = (payload: SendChatMessagePayload): FormData | { content: string } => {
  const content = payload.content?.trim() ?? '';

  if (payload.attachment) {
    const formData = new FormData();
    if (content) formData.append('content', content);
    formData.append('attachment', payload.attachment);
    return formData;
  }

  return { content };
};

export const chatService = {
  openConversation: (payload: OpenConversationPayload): Promise<ApiResponse<ChatConversation>> =>
    apiPost<ApiResponse<ChatConversation>>('/chats/conversations', payload),

  openListingConversation: (listingId: number): Promise<ApiResponse<ChatConversation>> =>
    apiPost<ApiResponse<ChatConversation>>(`/chats/conversations/listing/${listingId}`),

  getConversations: (page = 0, size = 20): Promise<ApiResponse<ChatConversationPage>> =>
    apiGet<ApiResponse<ChatConversationPage>>('/chats/conversations', {
      params: { page, size },
    }),

  getConversation: (id: number): Promise<ApiResponse<ChatConversation>> =>
    apiGet<ApiResponse<ChatConversation>>(`/chats/conversations/${id}`),

  deleteConversation: (id: number): Promise<ApiResponse<void>> =>
    apiDelete<ApiResponse<void>>(`/chats/conversations/${id}`),

  getMessages: (id: number, page = 0, size = 30): Promise<ApiResponse<ChatMessagePage>> =>
    apiGet<ApiResponse<ChatMessagePage>>(`/chats/conversations/${id}/messages`, {
      params: { page, size },
    }),

  sendMessage: (
    id: number,
    payload: SendChatMessagePayload,
  ): Promise<ApiResponse<ChatMessage>> =>
    apiPost<ApiResponse<ChatMessage>>(
      `/chats/conversations/${id}/messages`,
      buildMessageBody(payload),
    ),

  markConversationRead: (id: number): Promise<ApiResponse<number>> =>
    apiPatch<ApiResponse<number>>(`/chats/conversations/${id}/read`),

  setConversationMuted: (
    id: number,
    muted: boolean,
  ): Promise<ApiResponse<ChatConversation>> =>
    apiPatch<ApiResponse<ChatConversation>>(`/chats/conversations/${id}/mute`, { muted }),

  markConversationActive: (id: number): Promise<ApiResponse<void>> =>
    apiPut<ApiResponse<void>>(`/chats/conversations/${id}/active`),

  clearConversationActive: (id: number): Promise<ApiResponse<void>> =>
    apiDelete<ApiResponse<void>>(`/chats/conversations/${id}/active`),

  getUnreadCount: (): Promise<ApiResponse<{ unreadCount: number }>> =>
    apiGet<ApiResponse<{ unreadCount: number }>>('/chats/unread-count'),
};
