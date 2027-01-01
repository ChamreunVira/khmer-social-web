import type { NotificationItem } from '../types/notification';

export type CrossTabNotificationMessage =
  | {
      type: 'notification';
      source: string;
      item: NotificationItem;
    }
  | {
      type: 'sync';
      source: string;
      action: 'READ' | 'READ_ALL';
      notificationId?: number | null;
    };

const CHANNEL_NAME = 'khsocial-notifications';
const STORAGE_KEY = 'khsocial_notifications_event';

export interface CrossTabChannel {
  post: (message: CrossTabNotificationMessage) => void;
  close: () => void;
}

export const createCrossTabChannel = (
  onMessage: (message: CrossTabNotificationMessage) => void,
): CrossTabChannel => {
  if (typeof window === 'undefined') {
    return { post: () => undefined, close: () => undefined };
  }

  if (typeof BroadcastChannel !== 'undefined') {
    const channel = new BroadcastChannel(CHANNEL_NAME);
    channel.onmessage = (event: MessageEvent) => {
      const message = event.data as CrossTabNotificationMessage | null;
      if (message && typeof message === 'object' && 'type' in message) {
        onMessage(message);
      }
    };
    return {
      post: (message) => channel.postMessage(message),
      close: () => channel.close(),
    };
  }

  const onStorage = (event: StorageEvent) => {
    if (event.key !== STORAGE_KEY || !event.newValue) return;
    try {
      const message = JSON.parse(event.newValue) as CrossTabNotificationMessage & { _nonce?: string };
      if (message && typeof message === 'object' && 'type' in message) {
        onMessage(message);
      }
    } catch {
      // Ignore malformed cross-tab events.
    }
  };
  window.addEventListener('storage', onStorage);
  return {
    post: (message) => {
      try {
        localStorage.setItem(
          STORAGE_KEY,
          JSON.stringify({ ...message, _nonce: `${Date.now()}-${Math.random()}` }),
        );
      } catch {
        // Storage can be unavailable (private mode/quota); cross-tab sync is best effort.
      }
    },
    close: () => window.removeEventListener('storage', onStorage),
  };
};
