import { createContext, useContext } from "react";
import type { NotificationItem } from "../types/notification";

export interface NotificationContextValue {
  notifications: NotificationItem[];
  unreadCount: number;
  loading: boolean;
  loaded: boolean;
  error: string | null;
  hasMore: boolean;
  handledRequestIds: Record<number, "accepted" | "rejected">;
  busyRequestId: number | null;
  connected: boolean;
  refresh: () => Promise<void>;
  loadMore: () => Promise<void>;
  markAsRead: (notification: NotificationItem) => Promise<void>;
  markAllAsRead: () => Promise<void>;
  respondToFriendRequest: (
    notification: NotificationItem,
    action: "accept" | "reject",
  ) => Promise<void>;
}

export const NotificationContext = createContext<NotificationContextValue | null>(null);

export const useNotificationsContext = (): NotificationContextValue => {
  const ctx = useContext(NotificationContext);
  if (!ctx) {
    throw new Error("useNotificationsContext must be used inside NotificationProvider");
  }
  return ctx;
};
