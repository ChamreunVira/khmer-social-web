import React, { useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Client } from '@stomp/stompjs';
import { useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import { AppContextProvider } from './appContext';
import { NotificationContext, type NotificationContextValue } from './notificationContext';
import { notificationService } from '../service/notificationService';
import { friendService } from '../service/friendService';
import type { NotificationItem } from '../types/notification';
import { getApiErrorMessage } from '../lib/apiError';
import { getDisplayName } from '../lib/format';
import { getNotificationTarget, getNotificationText } from '../lib/notificationUtils';
import { getToken } from '../utils/tokenManager';
import { getWebSocketUrl } from '../lib/wsUrl';
import { playNotificationSound } from '../lib/sound';

const PAGE_SIZE = 20;

const mergeUniqueNotifications = (current: NotificationItem[], incoming: NotificationItem[]): NotificationItem[] => {
  const seen = new Set(current.map((item) => item.id));
  const additions = incoming.filter((item) => {
    if (seen.has(item.id)) return false;
    seen.add(item.id);
    return true;
  });
  return additions.length > 0 ? [...current, ...additions] : current;
};

export const NotificationProvider: React.FC<React.PropsWithChildren> = ({ children }) => {
  const appContext = useContext(AppContextProvider);
  const isLoggedIn = appContext?.isLoggedIn ?? false;
  const userId = appContext?.userProfile?.id ?? null;
  const navigate = useNavigate();

  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState<number>(0);
  const [loading, setLoading] = useState<boolean>(false);
  const [loaded, setLoaded] = useState<boolean>(false);
  const [hasMore, setHasMore] = useState<boolean>(false);
  const [page, setPage] = useState<number>(0);
  const [handledRequestIds, setHandledRequestIds] = useState<Record<number, 'accepted' | 'rejected'>>({});
  const [busyRequestId, setBusyRequestId] = useState<number | null>(null);
  const [connected, setConnected] = useState<boolean>(false);

  const clientRef = useRef<Client | null>(null);
  const notificationsRef = useRef<NotificationItem[]>(notifications);
  notificationsRef.current = notifications;

  const fetchUnreadCount = useCallback(async () => {
    if (!isLoggedIn) return;
    try {
      const response = await notificationService.getUnreadCount();
      if (response.success && response.data) {
        setUnreadCount(response.data.unreadCount);
      }
    } catch (error) {
      console.error('Failed to fetch unread notification count:', error);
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
          setNotifications((prev) => (append ? mergeUniqueNotifications(prev, content) : content));
          setPage(response.data.page);
          setHasMore(response.data.hasNext);
          setLoaded(true);
        }
      } catch (error) {
        toast.error(getApiErrorMessage(error, 'Failed to load notifications.'));
      } finally {
        setLoading(false);
      }
    },
    [isLoggedIn],
  );

  const markAsRead = useCallback(async (notification: NotificationItem) => {
    if (notification.isRead) return;
    setNotifications((prev) => prev.map((item) => (item.id === notification.id ? { ...item, isRead: true } : item)));
    setUnreadCount((prev) => Math.max(0, prev - 1));
    try {
      await notificationService.markAsRead(notification.id);
    } catch (error) {
      setNotifications((prev) => prev.map((item) => (item.id === notification.id ? { ...item, isRead: false } : item)));
      setUnreadCount((prev) => prev + 1);
      toast.error(getApiErrorMessage(error, 'Could not mark notification as read.'));
    }
  }, []);

  const markAllAsRead = useCallback(async () => {
    if (unreadCount === 0) return;
    setNotifications((prev) => prev.map((item) => ({ ...item, isRead: true })));
    setUnreadCount(0);
    try {
      await notificationService.markAllAsRead();
    } catch (error) {
      await fetchPage(0, false);
      await fetchUnreadCount();
      toast.error(getApiErrorMessage(error, 'Could not mark notifications as read.'));
    }
  }, [fetchPage, fetchUnreadCount, unreadCount]);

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
      } catch (error) {
        toast.error(getApiErrorMessage(error, `Failed to ${action} friend request.`));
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
      setUnreadCount(0);
      setLoaded(false);
      setHasMore(false);
      setPage(0);
      setHandledRequestIds({});
      setConnected(false);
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
        client.subscribe('/user/queue/notifications', (frame) => {
          try {
            const incoming = JSON.parse(frame.body) as NotificationItem | null;
            if (!incoming || typeof incoming.id !== 'number') return;

            const exists = notificationsRef.current.some((item) => item.id === incoming.id);
            if (exists) return;

            notificationsRef.current = [incoming, ...notificationsRef.current];
            setNotifications((prev) => (prev.some((item) => item.id === incoming.id) ? prev : [incoming, ...prev]));
            if (!incoming.isRead) {
              setUnreadCount((prev) => prev + 1);
            }

            if (incoming.type !== 'CHAT_MESSAGE') {
              playNotificationSound();
            }

            const actorName = getDisplayName(incoming.actor);
            const message = `${actorName} ${getNotificationText(incoming)}`;
            toast.info(message, {
              onClick: () => {
                void markAsRead(incoming);
                navigate(getNotificationTarget(incoming));
              },
              toastId: `notif-${incoming.id}`,
            });
          } catch (error) {
            console.error('Failed to parse incoming notification:', error);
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
  }, [fetchUnreadCount, isLoggedIn, markAsRead, navigate, userId]);

  const refresh = useCallback(async () => {
    await Promise.all([fetchPage(0, false), fetchUnreadCount()]);
  }, [fetchPage, fetchUnreadCount]);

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
