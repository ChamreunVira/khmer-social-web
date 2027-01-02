import React, { useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Client } from '@stomp/stompjs';
import { useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import { AppContextProvider } from '../../../app/appContext';
import { ChatContext } from '../../chat';
import { NotificationContext, type NotificationContextValue } from './notificationContext';
import { notificationService } from '../api/notificationService';
import { friendService } from '../../friends';
import type { NotificationItem, NotificationSyncEvent } from '../types/notification';
import { getApiErrorMessage } from '../../../lib/apiError';
import { getDisplayName } from '../../../lib/format';
import { getNotificationMessage, getNotificationTarget, getNotificationText } from '../utils/notificationUtils';
import NotificationToast from '../components/NotificationToast';
import {
  createCrossTabChannel,
  type CrossTabChannel,
  type CrossTabNotificationMessage,
} from '../utils/crossTabChannel';
import { getToken } from '../../../lib/tokenManager';
import { getWebSocketUrl } from '../../../lib/wsUrl';
import { playNotificationSound } from '../../../lib/sound';

const PAGE_SIZE = 20;
const TOAST_CLAIMS_KEY = 'khsocial_notification_toast_claims';
const POPUP_DEDUPE_WINDOW_MS = 60_000;
const CHAT_GROUP_WINDOW_MS = 15_000;

const extractPositiveNumber = (value: unknown): number | null => {
  if (typeof value === 'number' && Number.isFinite(value) && value > 0) return value;
  if (typeof value === 'string' && value.trim() !== '') {
    const parsed = Number(value);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
  }
  return null;
};

const getChatConversationId = (item: NotificationItem): number | null => {
  if (item.type !== 'CHAT_MESSAGE') return null;
  return (
    extractPositiveNumber(item.data?.conversationId) ??
    extractPositiveNumber(item.referenceId)
  );
};

const extractConversationIdFromUrl = (url: unknown): number | null => {
  if (typeof url !== 'string') return null;
  const match = url.match(/\/(?:messages|chats)\/(\d+)/);
  return match ? extractPositiveNumber(match[1]) : null;
};

const mergeUniqueNotifications = (current: NotificationItem[], incoming: NotificationItem[]): NotificationItem[] => {
  const seen = new Set(current.map((item) => item.id));
  const additions = incoming.filter((item) => {
    if (seen.has(item.id)) return false;
    seen.add(item.id);
    return true;
  });
  return additions.length > 0 ? [...current, ...additions] : current;
};

/**
 * Claims the right to display a toast/sound for a notification in this browser.
 * Across multiple open tabs, only the tab that successfully claims the id shows
 * the popup, preventing duplicate toasts.
 */
const claimNotificationPopup = (notificationId: number): boolean => {
  try {
    const now = Date.now();
    const raw = localStorage.getItem(TOAST_CLAIMS_KEY);
    const parsed = raw ? (JSON.parse(raw) as Record<string, unknown>) : {};
    const active: Record<string, number> = {};
    if (parsed && typeof parsed === 'object') {
      for (const [id, timestamp] of Object.entries(parsed)) {
        if (typeof timestamp === 'number' && now - timestamp < POPUP_DEDUPE_WINDOW_MS) {
          active[id] = timestamp;
        }
      }
    }
    const key = String(notificationId);
    if (active[key]) {
      localStorage.setItem(TOAST_CLAIMS_KEY, JSON.stringify(active));
      return false;
    }
    active[key] = now;
    localStorage.setItem(TOAST_CLAIMS_KEY, JSON.stringify(active));
    return true;
  } catch {
    return true;
  }
};

const showBrowserTabNotification = (
  title: string,
  body: string,
  icon: string | null | undefined,
  tag: string,
  onClick: () => void,
): void => {
  if (typeof window === 'undefined' || !('Notification' in window)) return;
  if (document.visibilityState === 'visible') return;
  if (Notification.permission !== 'granted') return;
  try {
    const nativeNotification = new Notification(title, {
      body,
      icon: icon || '/icons/icon-192.png',
      badge: '/favicon.svg',
      tag,
    });
    nativeNotification.onclick = () => {
      window.focus();
      onClick();
      nativeNotification.close();
    };
  } catch {
    // Some mobile browsers require ServiceWorkerRegistration.showNotification instead.
  }
};

export const NotificationProvider: React.FC<React.PropsWithChildren> = ({ children }) => {
  const appContext = useContext(AppContextProvider);
  const chatContext = useContext(ChatContext);
  const isLoggedIn = appContext?.isLoggedIn ?? false;
  const userId = appContext?.userProfile?.id ?? null;
  const navigate = useNavigate();
  const activeConversationId = chatContext?.activeConversationId ?? null;

  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState<number>(0);
  const [loading, setLoading] = useState<boolean>(false);
  const [loaded, setLoaded] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState<boolean>(false);
  const [page, setPage] = useState<number>(0);
  const [handledRequestIds, setHandledRequestIds] = useState<Record<number, 'accepted' | 'rejected'>>({});
  const [busyRequestId, setBusyRequestId] = useState<number | null>(null);
  const [connected, setConnected] = useState<boolean>(false);

  const clientRef = useRef<Client | null>(null);
  const notificationsRef = useRef<NotificationItem[]>(notifications);
  notificationsRef.current = notifications;
  const isLoggedInRef = useRef(isLoggedIn);
  isLoggedInRef.current = isLoggedIn;
  const navigateRef = useRef(navigate);
  navigateRef.current = navigate;
  const channelRef = useRef<CrossTabChannel | null>(null);
  const instanceIdRef = useRef(`tab-${Math.random().toString(36).slice(2)}-${Date.now()}`);
  const connectedOnceRef = useRef(false);
  const activeConversationIdRef = useRef<number | null>(activeConversationId);
  activeConversationIdRef.current = activeConversationId;
  const chatToastStateRef = useRef<Record<string, { count: number; lastAt: number }>>({});

  const isViewingChatConversation = useCallback((conversationId: number | null): boolean => {
    if (conversationId === null) return false;
    if (activeConversationIdRef.current !== conversationId) return false;
    return typeof document === 'undefined' || document.visibilityState === 'visible';
  }, []);

  const postChannel = useCallback((message: CrossTabNotificationMessage) => {
    channelRef.current?.post(message);
  }, []);

  const fetchUnreadCount = useCallback(async () => {
    if (!isLoggedIn) return;
    try {
      const response = await notificationService.getUnreadCount();
      if (response.success && response.data) {
        setUnreadCount(response.data.unreadCount);
      }
    } catch (fetchError) {
      console.error('Failed to fetch unread notification count:', fetchError);
    }
  }, [isLoggedIn]);

  const fetchPage = useCallback(
    async (pageNumber: number, append: boolean) => {
      if (!isLoggedIn) return;
      setLoading(true);
      try {
        const response = await notificationService.getNotifications(pageNumber, PAGE_SIZE);
        if (response.success && response.data) {
          const content = response.data.content ?? [];
          setNotifications((prev) => {
            const next = append ? mergeUniqueNotifications(prev, content) : content;
            notificationsRef.current = next;
            return next;
          });
          setPage(response.data.page);
          setHasMore(response.data.hasNext);
          setLoaded(true);
          setError(null);
        } else {
          throw new Error(response.message || 'Failed to load notifications.');
        }
      } catch (fetchError) {
        const message = getApiErrorMessage(fetchError, 'Failed to load notifications.');
        setError(message);
        toast.error(message);
      } finally {
        setLoading(false);
      }
    },
    [isLoggedIn],
  );

  const markLocalRead = useCallback((notificationId: number): boolean => {
    const target = notificationsRef.current.find((item) => item.id === notificationId);
    if (!target || target.isRead) return false;
    const next = notificationsRef.current.map((item) =>
      item.id === notificationId ? { ...item, isRead: true } : item,
    );
    notificationsRef.current = next;
    setNotifications(next);
    setUnreadCount((prev) => Math.max(0, prev - 1));
    return true;
  }, []);

  const markAsRead = useCallback(
    async (notification: NotificationItem) => {
      if (notification.isRead) return;
      const current = notificationsRef.current.find((item) => item.id === notification.id);
      if (current?.isRead) return;
      markLocalRead(notification.id);
      postChannel({
        type: 'sync',
        source: instanceIdRef.current,
        action: 'READ',
        notificationId: notification.id,
      });
      try {
        await notificationService.markAsRead(notification.id);
      } catch (markError) {
        const latest = notificationsRef.current.find((item) => item.id === notification.id);
        if (latest?.isRead) {
          const reverted = notificationsRef.current.map((item) =>
            item.id === notification.id ? { ...item, isRead: false } : item,
          );
          notificationsRef.current = reverted;
          setNotifications(reverted);
          setUnreadCount((prev) => prev + 1);
        }
        toast.error(getApiErrorMessage(markError, 'Could not mark notification as read.'));
      }
    },
    [markLocalRead, postChannel],
  );

  const applyIncoming = useCallback(
    (incoming: NotificationItem, source: 'stomp' | 'cross-tab') => {
      if (!incoming || typeof incoming.id !== 'number') return;
      if (!isLoggedInRef.current) return;
      const exists = notificationsRef.current.some((item) => item.id === incoming.id);
      if (exists) return;

      const next = [incoming, ...notificationsRef.current];
      notificationsRef.current = next;
      setNotifications((prev) => (prev.some((item) => item.id === incoming.id) ? prev : [incoming, ...prev]));
      if (!incoming.isRead) {
        setUnreadCount((prev) => prev + 1);
      }

      const chatConversationId = getChatConversationId(incoming);
      if (isViewingChatConversation(chatConversationId)) {
        // The same conversation is open and visible in this tab; the Chat page
        // already displays the message and marks it read. Do not alert twice.
        void markAsRead(incoming);
        if (source === 'stomp') {
          postChannel({ type: 'notification', source: instanceIdRef.current, item: incoming });
        }
        return;
      }

      if (source === 'stomp') {
        postChannel({ type: 'notification', source: instanceIdRef.current, item: incoming });
        if (claimNotificationPopup(incoming.id)) {
          const actorName = getDisplayName(incoming.actor);
          const actorAvatar = incoming.actor?.profile;
          const openTarget = () => {
            void markAsRead(incoming);
            navigateRef.current(getNotificationTarget(incoming));
          };

          if (incoming.type === 'CHAT_MESSAGE') {
            const message = getNotificationMessage(incoming, actorName);
            const key = String(chatConversationId ?? incoming.referenceId ?? 'unknown');
            const now = Date.now();
            const previous = chatToastStateRef.current[key];
            const count =
              previous && now - previous.lastAt < CHAT_GROUP_WINDOW_MS
                ? previous.count + 1
                : 1;
            chatToastStateRef.current[key] = { count, lastAt: now };
            const title = count > 1 ? `${actorName} (+${count - 1} more)` : actorName;
            toast(
              <NotificationToast
                actorName={actorName}
                actorAvatar={actorAvatar}
                verified={incoming.actor?.verified}
                title={title}
                body={message}
              />,
              {
                onClick: openTarget,
                toastId: `chat-${key}`,
              },
            );
            showBrowserTabNotification(title, message, actorAvatar, `chat-${key}`, openTarget);
          } else {
            playNotificationSound();
            const fallbackTitle = `${actorName} ${getNotificationText(incoming)}`;
            const title = incoming.title?.trim() || fallbackTitle;
            const body = incoming.body?.trim() || (incoming.title?.trim() ? fallbackTitle : '');
            toast(
              <NotificationToast
                actorName={actorName}
                actorAvatar={actorAvatar}
                verified={incoming.actor?.verified}
                title={title}
                body={body}
              />,
              {
                onClick: openTarget,
                toastId: `notif-${incoming.id}`,
              },
            );
            showBrowserTabNotification(
              title,
              body || fallbackTitle,
              actorAvatar,
              `khsocial-notification-${incoming.id}`,
              openTarget,
            );
          }
        }
      }
    },
    [isViewingChatConversation, markAsRead, postChannel],
  );

  const applySync = useCallback(
    (action: 'READ' | 'READ_ALL', notificationId?: number | null) => {
      if (action === 'READ' && typeof notificationId === 'number') {
        markLocalRead(notificationId);
      } else if (action === 'READ_ALL') {
        const next = notificationsRef.current.map((item) =>
          item.isRead ? item : { ...item, isRead: true },
        );
        notificationsRef.current = next;
        setNotifications(next);
        setUnreadCount(0);
      }
    },
    [markLocalRead],
  );

  // Cross-tab sync (same browser tabs) for new notifications and read state.
  useEffect(() => {
    const channel = createCrossTabChannel((message) => {
      if (message.source === instanceIdRef.current) return;
      if (!isLoggedInRef.current) return;
      if (message.type === 'notification') {
        applyIncoming(message.item, 'cross-tab');
      } else if (message.type === 'sync') {
        applySync(message.action, message.notificationId);
      }
    });
    channelRef.current = channel;
    return () => {
      channel.close();
      channelRef.current = null;
    };
  }, [applyIncoming, applySync]);

  const markAllAsRead = useCallback(async () => {
    const previousNotifications = notificationsRef.current;
    const hadUnread = previousNotifications.some((item) => !item.isRead);
    if (unreadCount === 0 && !hadUnread) return;

    const previousUnreadCount = unreadCount;
    const next = previousNotifications.map((item) => (item.isRead ? item : { ...item, isRead: true }));
    notificationsRef.current = next;
    setNotifications(next);
    setUnreadCount(0);
    postChannel({ type: 'sync', source: instanceIdRef.current, action: 'READ_ALL' });

    try {
      await notificationService.markAllAsRead();
    } catch (markError) {
      notificationsRef.current = previousNotifications;
      setNotifications(previousNotifications);
      setUnreadCount(previousUnreadCount);
      await fetchUnreadCount();
      toast.error(getApiErrorMessage(markError, 'Could not mark notifications as read.'));
    }
  }, [fetchUnreadCount, postChannel, unreadCount]);

  const respondToFriendRequest = useCallback(
    async (notification: NotificationItem, action: 'accept' | 'reject') => {
      const requestId = notification.referenceId;
      if (!requestId || busyRequestId === requestId) return;
      setBusyRequestId(requestId);
      try {
        if (action === 'accept') {
          await friendService.accept(requestId);
          toast.success('Friend request accepted');
          setHandledRequestIds((prev) => ({ ...prev, [requestId]: 'accepted' }));
        } else {
          await friendService.reject(requestId);
          toast.success('Friend request declined');
          setHandledRequestIds((prev) => ({ ...prev, [requestId]: 'rejected' }));
        }
        await markAsRead(notification);
      } catch (requestError) {
        toast.error(getApiErrorMessage(requestError, `Failed to ${action} friend request.`));
      } finally {
        setBusyRequestId(null);
      }
    },
    [busyRequestId, markAsRead],
  );

  // Load initial unread count & connect STOMP WebSocket when authenticated
  useEffect(() => {
    if (!isLoggedIn || !userId) {
      setNotifications([]);
      notificationsRef.current = [];
      setUnreadCount(0);
      setLoaded(false);
      setError(null);
      setHasMore(false);
      setPage(0);
      setHandledRequestIds({});
      setConnected(false);
      connectedOnceRef.current = false;
      if (clientRef.current) {
        void clientRef.current.deactivate();
        clientRef.current = null;
      }
      return;
    }

    void fetchUnreadCount();

    const token = getToken();
    if (!token) {
      return;
    }

    const client = new Client({
      brokerURL: getWebSocketUrl(),
      connectHeaders: {
        Authorization: `Bearer ${token}`,
      },
      reconnectDelay: 5000,
      heartbeatIncoming: 15000,
      heartbeatOutgoing: 15000,
      onConnect: () => {
        setConnected(true);
        if (connectedOnceRef.current) {
          void fetchUnreadCount();
        } else {
          connectedOnceRef.current = true;
        }
        client.subscribe('/user/queue/notifications', (frame) => {
          try {
            const incoming = JSON.parse(frame.body) as NotificationItem | null;
            if (!incoming || typeof incoming.id !== 'number') return;
            applyIncoming(incoming, 'stomp');
          } catch (parseError) {
            console.error('Failed to parse incoming notification:', parseError);
          }
        });
        client.subscribe('/user/queue/notification-events', (frame) => {
          try {
            const event = JSON.parse(frame.body) as NotificationSyncEvent | null;
            if (!event || (event.type !== 'READ' && event.type !== 'READ_ALL')) return;
            applySync(event.type, event.notificationId ?? null);
            postChannel({
              type: 'sync',
              source: instanceIdRef.current,
              action: event.type,
              notificationId: event.notificationId ?? null,
            });
          } catch (parseError) {
            console.error('Failed to parse notification sync event:', parseError);
          }
        });
      },
      onDisconnect: () => setConnected(false),
      onWebSocketClose: () => setConnected(false),
      onStompError: (frame) => {
        console.warn('STOMP error:', frame.headers.message);
        setConnected(false);
      },
    });

    clientRef.current = client;
    client.activate();

    return () => {
      setConnected(false);
      void client.deactivate();
      if (clientRef.current === client) {
        clientRef.current = null;
      }
    };
  }, [applyIncoming, applySync, fetchUnreadCount, isLoggedIn, postChannel, userId]);

  const refresh = useCallback(async () => {
    await Promise.all([fetchPage(0, false), fetchUnreadCount()]);
  }, [fetchPage, fetchUnreadCount]);

  // Service worker fallbacks: when a foreground push arrives while STOMP is down,
  // reconcile with the server and show a single in-app toast; when a system
  // notification click cannot navigate the existing tab, route through the SPA.
  useEffect(() => {
    if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;
    const handleServiceWorkerMessage = (event: MessageEvent) => {
      const message = event.data as
        | {
            type?: string;
            payload?: {
              title?: string;
              body?: string;
              url?: string;
              notificationId?: number | null;
              type?: string | null;
              data?: Record<string, unknown> | null;
            };
            url?: string;
          }
        | null;
      if (!message || typeof message !== 'object') return;

      if (message.type === 'KH_PUSH_RECEIVED' && message.payload) {
        const payload = message.payload;
        void refresh();
        if (!isLoggedInRef.current) return;
        const notificationId =
          typeof payload.notificationId === 'number' ? payload.notificationId : null;
        if (
          notificationId !== null &&
          notificationsRef.current.some((item) => item.id === notificationId)
        ) {
          return;
        }
        if (notificationId !== null && !claimNotificationPopup(notificationId)) return;
        const targetUrl =
          typeof payload.url === 'string' && payload.url.startsWith('/') ? payload.url : '/';
        const chatConversationId =
          payload.type === 'CHAT_MESSAGE'
            ? extractPositiveNumber(payload.data?.conversationId) ??
              extractConversationIdFromUrl(targetUrl)
            : null;
        if (isViewingChatConversation(chatConversationId)) {
          return;
        }
        const title = typeof payload.title === 'string' && payload.title.trim() ? payload.title.trim() : '';
        const body = typeof payload.body === 'string' && payload.body.trim() ? payload.body.trim() : '';
        const text = title && body ? `${title}: ${body}` : body || title || 'You have a new notification.';
        if (payload.type !== 'CHAT_MESSAGE') {
          playNotificationSound();
        }
        if (payload.type === 'CHAT_MESSAGE') {
          const key = String(chatConversationId ?? 'unknown');
          const now = Date.now();
          const previous = chatToastStateRef.current[key];
          const count =
            previous && now - previous.lastAt < CHAT_GROUP_WINDOW_MS
              ? previous.count + 1
              : 1;
          chatToastStateRef.current[key] = { count, lastAt: now };
          toast.info(count > 1 ? `${text} (+${count - 1} more)` : text, {
            toastId: `chat-${key}`,
            onClick: () => navigateRef.current(targetUrl),
          });
          return;
        }
        toast.info(text, {
          toastId: notificationId !== null ? `notif-${notificationId}` : undefined,
          onClick: () => navigateRef.current(targetUrl),
        });
        return;
      }

      if (message.type === 'KH_NOTIFICATION_CLICK' && typeof message.url === 'string') {
        const rawUrl = message.url;
        if (rawUrl.startsWith('/')) {
          navigateRef.current(rawUrl);
          return;
        }
        try {
          const parsed = new URL(rawUrl, window.location.origin);
          if (parsed.origin === window.location.origin) {
            navigateRef.current(`${parsed.pathname}${parsed.search}${parsed.hash}`);
          }
        } catch {
          // Ignore malformed navigation targets from the service worker.
        }
      }
    };
    navigator.serviceWorker.addEventListener('message', handleServiceWorkerMessage);
    return () => navigator.serviceWorker.removeEventListener('message', handleServiceWorkerMessage);
  }, [isViewingChatConversation, refresh]);

  const loadMore = useCallback(async () => {
    if (loading || !hasMore) return;
    await fetchPage(page + 1, true);
  }, [fetchPage, hasMore, loading, page]);

  const value = useMemo<NotificationContextValue>(
    () => ({
      notifications,
      unreadCount,
      loading,
      loaded,
      error,
      hasMore,
      handledRequestIds,
      busyRequestId,
      connected,
      refresh,
      loadMore,
      markAsRead,
      markAllAsRead,
      respondToFriendRequest,
    }),
    [
      notifications,
      unreadCount,
      loading,
      loaded,
      error,
      hasMore,
      handledRequestIds,
      busyRequestId,
      connected,
      refresh,
      loadMore,
      markAsRead,
      markAllAsRead,
      respondToFriendRequest,
    ],
  );

  return <NotificationContext.Provider value={value}>{children}</NotificationContext.Provider>;
};
