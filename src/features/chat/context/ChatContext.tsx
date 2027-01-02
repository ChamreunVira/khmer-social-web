import React, { useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Client } from '@stomp/stompjs';
import { AppContextProvider } from '../../../app/appContext';
import { ChatContext, type ChatContextValue } from './chatContext';
import { chatService } from '../api/chatService';
import type {
  ChatConversation,
  ChatConversationMuteEvent,
  ChatMessage,
  ChatPresenceEvent,
  ChatPresenceState,
  ChatReadReceiptEvent,
  ChatRealtimeEvent,
  ChatUnreadSyncEvent,
} from '../types/chat';
import { getToken } from '../../../lib/tokenManager';
import { getWebSocketUrl } from '../../../lib/wsUrl';
import { playChatMessageSound, unlockAudio } from '../../../lib/sound';

const PAGE_SIZE = 30;

const isDocumentVisible = (): boolean =>
  typeof document === 'undefined' || document.visibilityState === 'visible';

const mergeUniqueConversations = (
  current: ChatConversation[],
  incoming: ChatConversation[],
): ChatConversation[] => {
  const seen = new Set(current.map((item) => item.id));
  const additions = incoming.filter((item) => {
    if (seen.has(item.id)) return false;
    seen.add(item.id);
    return true;
  });
  return additions.length > 0 ? [...current, ...additions] : current;
};

const previewFromMessage = (message: ChatMessage): string => {
  const content = message.content?.trim();
  if (content) return content.slice(0, 255);
  switch (message.type) {
    case 'IMAGE':
      return '[Image]';
    case 'AUDIO':
      return '[Audio]';
    case 'VIDEO':
      return '[Video]';
    default:
      return '[File]';
  }
};

export const ChatProvider: React.FC<React.PropsWithChildren> = ({ children }) => {
  const appContext = useContext(AppContextProvider);
  const isLoggedIn = appContext?.isLoggedIn ?? false;
  const currentUserId = appContext?.userProfile?.id ?? null;

  const [conversations, setConversations] = useState<ChatConversation[]>([]);
  const [unreadCount, setUnreadCount] = useState<number>(0);
  const [loading, setLoading] = useState<boolean>(false);
  const [loaded, setLoaded] = useState<boolean>(false);
  const [hasMore, setHasMore] = useState<boolean>(false);
  const [page, setPage] = useState<number>(0);
  const [activeConversationId, setActiveConversationIdState] = useState<number | null>(null);
  const [presenceByUserId, setPresenceByUserId] = useState<Record<number, ChatPresenceState>>({});

  const clientRef = useRef<Client | null>(null);
  const conversationsRef = useRef<ChatConversation[]>(conversations);
  conversationsRef.current = conversations;
  const loadedRef = useRef<boolean>(loaded);
  loadedRef.current = loaded;
  const activeConversationIdRef = useRef<number | null>(activeConversationId);
  activeConversationIdRef.current = activeConversationId;
  const messageListenersRef = useRef<Set<(message: ChatMessage) => void>>(new Set());
  const readReceiptListenersRef = useRef<Set<(event: ChatReadReceiptEvent) => void>>(new Set());

  const refreshUnreadCount = useCallback(async () => {
    if (!isLoggedIn) return;
    try {
      const response = await chatService.getUnreadCount();
      if (response.success && response.data) {
        setUnreadCount(response.data.unreadCount);
      }
    } catch (error) {
      console.error('Failed to fetch unread chat count:', error);
    }
  }, [isLoggedIn]);

  const fetchConversations = useCallback(
    async (pageNumber: number, append: boolean) => {
      if (!isLoggedIn) return;
      setLoading(true);
      try {
        const response = await chatService.getConversations(pageNumber, PAGE_SIZE);
        if (response.success && response.data) {
          const content = response.data.content ?? [];
          setConversations((prev) =>
            append ? mergeUniqueConversations(prev, content) : content,
          );
          if (content.length > 0) {
            setPresenceByUserId((prev) => {
              const next = { ...prev };
              content.forEach((conversation) => {
                const userId = conversation.otherParticipant?.userId;
                if (!userId) return;
                if (append && next[userId]) return;
                next[userId] = {
                  online: Boolean(conversation.otherParticipantOnline),
                  lastSeenAt: conversation.otherParticipantLastSeenAt ?? null,
                };
              });
              return next;
            });
          }
          setPage(response.data.page);
          setHasMore(response.data.hasNext);
          setLoaded(true);
        }
      } catch (error) {
        console.error('Failed to load conversations:', error);
      } finally {
        setLoading(false);
      }
    },
    [isLoggedIn],
  );

  const refreshConversations = useCallback(async () => {
    await fetchConversations(0, false);
    await refreshUnreadCount();
  }, [fetchConversations, refreshUnreadCount]);

  const loadMoreConversations = useCallback(async () => {
    if (loading || !hasMore) return;
    await fetchConversations(page + 1, true);
  }, [fetchConversations, hasMore, loading, page]);

  const setActiveConversationId = useCallback((conversationId: number | null) => {
    activeConversationIdRef.current = conversationId;
    setActiveConversationIdState(conversationId);
  }, []);

  const subscribeToMessages = useCallback((listener: (message: ChatMessage) => void) => {
    messageListenersRef.current.add(listener);
    return () => {
      messageListenersRef.current.delete(listener);
    };
  }, []);

  const subscribeToReadReceipts = useCallback((listener: (event: ChatReadReceiptEvent) => void) => {
    readReceiptListenersRef.current.add(listener);
    return () => {
      readReceiptListenersRef.current.delete(listener);
    };
  }, []);

  const markConversationRead = useCallback(
    async (conversationId: number) => {
      setConversations((prev) =>
        prev.map((conversation) =>
          conversation.id === conversationId
            ? { ...conversation, unreadCount: 0 }
            : conversation,
        ),
      );
      try {
        await chatService.markConversationRead(conversationId);
        await refreshUnreadCount();
      } catch (error) {
        console.error('Failed to mark conversation as read:', error);
      }
    },
    [refreshUnreadCount],
  );

  const handleIncomingMessage = useCallback(
    (incoming: ChatMessage) => {
      const isOwnMessage = incoming.sender?.userId === currentUserId;
      const isActiveConversation =
        activeConversationIdRef.current === incoming.conversationId && isDocumentVisible();
      const existingConversation = conversationsRef.current.find(
        (conversation) => conversation.id === incoming.conversationId,
      );
      const isMuted = Boolean(existingConversation?.muted);
      const exists = Boolean(existingConversation);

      if (!exists) {
        if (loadedRef.current) {
          void fetchConversations(0, false);
        }
      } else {
        setConversations((prev) => {
          const index = prev.findIndex(
            (conversation) => conversation.id === incoming.conversationId,
          );
          if (index === -1) return prev;

          const existing = prev[index];
          const shouldIncrementUnread = !isOwnMessage && !isActiveConversation;
          const updated: ChatConversation = {
            ...existing,
            lastMessagePreview: previewFromMessage(incoming),
            lastMessageAt: incoming.createdAt,
            unreadCount: shouldIncrementUnread
              ? existing.unreadCount + 1
              : existing.unreadCount,
          };

          return [updated, ...prev.slice(0, index), ...prev.slice(index + 1)];
        });
      }

      if (!isOwnMessage && !isActiveConversation) {
        setUnreadCount((prev) => prev + 1);
      }

      if (!isOwnMessage && !isMuted && !isActiveConversation) {
        playChatMessageSound();
      }

      messageListenersRef.current.forEach((listener) => listener(incoming));
    },
    [currentUserId, fetchConversations],
  );

  const setConversationMuted = useCallback(
    async (conversationId: number, muted: boolean): Promise<ChatConversation> => {
      const response = await chatService.setConversationMuted(conversationId, muted);
      if (!response.success || !response.data) {
        throw new Error(response.message || 'Failed to update conversation mute setting.');
      }
      const updated: ChatConversation = {
        ...response.data,
        muted: response.data.muted ?? muted,
      };
      setConversations((prev) =>
        prev.map((conversation) =>
          conversation.id === updated.id ? { ...conversation, ...updated } : conversation,
        ),
      );
      return updated;
    },
    [],
  );

  useEffect(() => {
    const handleGesture = () => {
      void unlockAudio();
    };
    window.addEventListener('pointerdown', handleGesture, { passive: true });
    window.addEventListener('keydown', handleGesture);
    window.addEventListener('touchstart', handleGesture, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', handleGesture);
      window.removeEventListener('keydown', handleGesture);
      window.removeEventListener('touchstart', handleGesture);
    };
  }, []);

  useEffect(() => {
    if (!isLoggedIn) return;
    const handleFocus = () => {
      void refreshUnreadCount();
    };
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        void refreshUnreadCount();
      }
    };
    window.addEventListener('focus', handleFocus);
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      window.removeEventListener('focus', handleFocus);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [isLoggedIn, refreshUnreadCount]);

  useEffect(() => {
    if (!isLoggedIn || !currentUserId) {
      setConversations([]);
      setUnreadCount(0);
      setLoading(false);
      setLoaded(false);
      setHasMore(false);
      setPage(0);
      setPresenceByUserId({});
      activeConversationIdRef.current = null;
      setActiveConversationIdState(null);
      if (clientRef.current) {
        void clientRef.current.deactivate();
        clientRef.current = null;
      }
      return;
    }

    void refreshUnreadCount();

    const token = getToken();
    if (!token) return;

    const client = new Client({
      brokerURL: getWebSocketUrl(),
      connectHeaders: {
        Authorization: `Bearer ${token}`,
      },
      reconnectDelay: 5000,
      heartbeatIncoming: 15000,
      heartbeatOutgoing: 15000,
      onConnect: () => {
        client.subscribe('/user/queue/messages', (frame) => {
          try {
            const incoming = JSON.parse(frame.body) as ChatMessage | null;
            if (
              !incoming ||
              typeof incoming.id !== 'number' ||
              typeof incoming.conversationId !== 'number'
            ) {
              return;
            }
            handleIncomingMessage(incoming);
          } catch (error) {
            console.error('Failed to parse incoming chat message:', error);
          }
        });

        client.subscribe('/user/queue/chat-events', (frame) => {
          try {
            const event = JSON.parse(frame.body) as ChatRealtimeEvent | null;
            if (!event || typeof event.eventType !== 'string') return;

            if (event.eventType === 'PRESENCE') {
              const presence = event as ChatPresenceEvent;
              if (typeof presence.userId !== 'number') return;
              setPresenceByUserId((prev) => ({
                ...prev,
                [presence.userId]: {
                  online: Boolean(presence.online),
                  lastSeenAt: presence.lastSeenAt ?? null,
                },
              }));
              return;
            }

            if (event.eventType === 'READ_RECEIPT') {
              const receipt = event as ChatReadReceiptEvent;
              if (typeof receipt.conversationId !== 'number') return;
              readReceiptListenersRef.current.forEach((listener) => listener(receipt));
              return;
            }

            if (event.eventType === 'UNREAD_SYNC') {
              const sync = event as ChatUnreadSyncEvent;
              if (typeof sync.unreadCount === 'number') {
                setUnreadCount(Math.max(0, sync.unreadCount));
              }
              if (typeof sync.conversationId === 'number') {
                const syncedConversationId = sync.conversationId;
                setConversations((prev) =>
                  prev.map((conversation) =>
                    conversation.id === syncedConversationId
                      ? { ...conversation, unreadCount: 0 }
                      : conversation,
                  ),
                );
              }
              return;
            }

            if (event.eventType === 'CONVERSATION_MUTED') {
              const muteEvent = event as ChatConversationMuteEvent;
              if (typeof muteEvent.conversationId !== 'number') return;
              setConversations((prev) =>
                prev.map((conversation) =>
                  conversation.id === muteEvent.conversationId
                    ? { ...conversation, muted: Boolean(muteEvent.muted) }
                    : conversation,
                ),
              );
            }
          } catch (error) {
            console.error('Failed to parse incoming chat event:', error);
          }
        });

        void refreshUnreadCount();
        if (loadedRef.current) {
          void fetchConversations(0, false);
        }
      },
      onStompError: (frame) => {
        console.warn('Chat STOMP error:', frame.headers.message);
      },
    });

    clientRef.current = client;
    client.activate();

    return () => {
      void client.deactivate();
      if (clientRef.current === client) {
        clientRef.current = null;
      }
    };
  }, [currentUserId, fetchConversations, handleIncomingMessage, isLoggedIn, refreshUnreadCount]);

  const value = useMemo<ChatContextValue>(
    () => ({
      conversations,
      unreadCount,
      loading,
      loaded,
      hasMore,
      activeConversationId,
      presenceByUserId,
      refreshConversations,
      refreshUnreadCount,
      loadMoreConversations,
      markConversationRead,
      setConversationMuted,
      setActiveConversationId,
      subscribeToMessages,
      subscribeToReadReceipts,
    }),
    [
      activeConversationId,
      conversations,
      hasMore,
      loaded,
      loadMoreConversations,
      loading,
      markConversationRead,
      presenceByUserId,
      refreshConversations,
      refreshUnreadCount,
      setConversationMuted,
      setActiveConversationId,
      subscribeToMessages,
      subscribeToReadReceipts,
      unreadCount,
    ],
  );

  return <ChatContext.Provider value={value}>{children}</ChatContext.Provider>;
};
