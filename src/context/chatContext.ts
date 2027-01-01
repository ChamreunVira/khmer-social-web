import { createContext, useContext } from 'react';
import type {
  ChatConversation,
  ChatMessage,
  ChatPresenceState,
  ChatReadReceiptEvent,
} from '../types/chat';

export interface ChatContextValue {
  conversations: ChatConversation[];
  unreadCount: number;
  loading: boolean;
  loaded: boolean;
  hasMore: boolean;
  activeConversationId: number | null;
  presenceByUserId: Record<number, ChatPresenceState>;
  refreshConversations: () => Promise<void>;
  refreshUnreadCount: () => Promise<void>;
  loadMoreConversations: () => Promise<void>;
  markConversationRead: (conversationId: number) => Promise<void>;
  setConversationMuted: (
    conversationId: number,
    muted: boolean,
  ) => Promise<ChatConversation>;
  setActiveConversationId: (conversationId: number | null) => void;
  subscribeToMessages: (listener: (message: ChatMessage) => void) => () => void;
  subscribeToReadReceipts: (listener: (event: ChatReadReceiptEvent) => void) => () => void;
}

export const ChatContext = createContext<ChatContextValue | null>(null);

export const useChatContext = (): ChatContextValue => {
  const ctx = useContext(ChatContext);
  if (!ctx) {
    throw new Error('useChatContext must be used inside ChatProvider');
  }
  return ctx;
};
