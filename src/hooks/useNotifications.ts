import { useCallback, useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import { notificationService } from '../service/notificationService';
import { friendService } from '../service/friendService';
import type { NotificationItem } from '../types/notification';
import { getApiErrorMessage } from '../lib/apiError';

const PAGE_SIZE = 20;

export const useNotifications = (enabled: boolean) => {
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState<number>(0);
  const [loading, setLoading] = useState<boolean>(false);
  const [loaded, setLoaded] = useState<boolean>(false);
  const [hasMore, setHasMore] = useState<boolean>(false);
  const [page, setPage] = useState<number>(0);
  const [handledRequestIds, setHandledRequestIds] = useState<Record<number, 'accepted' | 'rejected'>>({});
  const [busyRequestId, setBusyRequestId] = useState<number | null>(null);

  const fetchUnreadCount = useCallback(async () => {
    if (!enabled) return;
    try {
      const response = await notificationService.getUnreadCount();
      if (response.success && response.data) {
        setUnreadCount(response.data.unreadCount);
      }
    } catch (error) {
      console.error('Failed to fetch unread notification count:', error);
    }
  }, [enabled]);

  const fetchPage = useCallback(
    async (pageNumber: number, append: boolean) => {
      if (!enabled) return;
      setLoading(true);
      try {
        const response = await notificationService.getNotifications(pageNumber, PAGE_SIZE);
        if (response.success && response.data) {
          setNotifications((prev) =>
            append ? [...prev, ...response.data.content] : response.data.content,
          );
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
    [enabled],
  );

  useEffect(() => {
    if (!enabled) {
      setNotifications([]);
      setUnreadCount(0);
      setLoaded(false);
      setHasMore(false);
      setPage(0);
      return;
    }
    void fetchUnreadCount();
  }, [enabled, fetchUnreadCount]);

  const refresh = useCallback(async () => {
    await Promise.all([fetchPage(0, false), fetchUnreadCount()]);
  }, [fetchPage, fetchUnreadCount]);

  const loadMore = useCallback(async () => {
    if (loading || !hasMore) return;
    await fetchPage(page + 1, true);
  }, [fetchPage, hasMore, loading, page]);

  const markAsRead = useCallback(async (notification: NotificationItem) => {
    if (notification.isRead) return;
    setNotifications((prev) =>
      prev.map((item) => (item.id === notification.id ? { ...item, isRead: true } : item)),
    );
    setUnreadCount((prev) => Math.max(0, prev - 1));
    try {
      await notificationService.markAsRead(notification.id);
    } catch (error) {
      // Revert optimistic state on failure
      setNotifications((prev) =>
        prev.map((item) => (item.id === notification.id ? { ...item, isRead: false } : item)),
      );
      setUnreadCount((prev) => prev + 1);
      toast.error(getApiErrorMessage(error, 'Could not mark notification as read.'));
    }
  }, []);

  const markAllAsRead = useCallback(async () => {
    if (unreadCount === 0) return;
    const prevNotifications = notifications;
    const prevUnread = unreadCount;
    setNotifications((prev) => prev.map((item) => ({ ...item, isRead: true })));
    setUnreadCount(0);
    try {
      await notificationService.markAllAsRead();
    } catch (error) {
      setNotifications(prevNotifications);
      setUnreadCount(prevUnread);
      toast.error(getApiErrorMessage(error, 'Could not mark notifications as read.'));
    }
  }, [notifications, unreadCount]);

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

  return {
    notifications,
    unreadCount,
    loading,
    loaded,
    hasMore,
    handledRequestIds,
    busyRequestId,
    refresh,
    loadMore,
    markAsRead,
    markAllAsRead,
    respondToFriendRequest,
  };
};
