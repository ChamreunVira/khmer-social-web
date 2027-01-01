/* global self, clients */
/* Service worker for background Web Push notifications. */
const DEFAULT_ICON = '/icons/icon-192.png';
const DEFAULT_BADGE = '/favicon.svg';

self.addEventListener('install', () => {
  void self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      await self.clients.claim();
    })(),
  );
});

self.addEventListener('push', (event) => {
  let payload = {};
  try {
    payload = event.data ? event.data.json() : {};
  } catch {
    try {
      payload = { body: event.data ? event.data.text() : '' };
    } catch {
      payload = {};
    }
  }

  const title = typeof payload.title === 'string' && payload.title.trim() ? payload.title : 'khsocial';
  const body =
    typeof payload.body === 'string' && payload.body.trim()
      ? payload.body
      : 'You have a new notification on khsocial.';
  const url = typeof payload.url === 'string' && payload.url ? payload.url : '/';
  const notificationId = payload.notificationId ?? null;
  const isChat = payload.type === 'CHAT_MESSAGE';
  const conversationId =
    payload.conversationId ?? (payload.data && payload.data.conversationId) ?? null;
  const tag =
    payload.tag ||
    (isChat && conversationId != null
      ? `chat-${conversationId}`
      : notificationId != null
        ? `khsocial-notification-${notificationId}`
        : `khsocial-${payload.type || 'update'}`);

  event.waitUntil(
    (async () => {
      const windowClients = await self.clients.matchAll({
        type: 'window',
        includeUncontrolled: true,
      });
      const focusedClient = windowClients.find((client) => client.focused && client.visibilityState === 'visible');

      // While the app is focused, the in-app STOMP notification (toast + badge)
      // is the single source of truth. This prevents duplicate foreground popups
      // and duplicate notifications across multiple open tabs.
      if (focusedClient) {
        focusedClient.postMessage({
          type: 'KH_PUSH_RECEIVED',
          payload: {
            title,
            body,
            url,
            notificationId,
            type: payload.type ?? null,
            data: payload.data ?? null,
            conversationId,
          },
        });
        return;
      }

      let displayBody = body;
      let chatCount = 1;
      if (isChat) {
        try {
          const existing = await self.registration.getNotifications({ tag });
          const prior = existing && existing.find((item) => item.tag === tag);
          if (prior && prior.data && typeof prior.data.chatCount === 'number') {
            chatCount = prior.data.chatCount + 1;
            displayBody = `${body} (+${chatCount - 1} more)`;
          } else if (prior) {
            chatCount = 2;
            displayBody = `${body} (+1 more)`;
          }
        } catch {
          // Grouping is best-effort; browsers may not expose existing notifications.
        }
      }

      await self.registration.showNotification(title, {
        body: displayBody,
        icon: payload.icon || payload.senderAvatar || DEFAULT_ICON,
        badge: payload.badge || DEFAULT_BADGE,
        tag,
        renotify: isChat && chatCount > 1,
        timestamp: Date.now(),
        data: {
          url,
          notificationId,
          type: payload.type ?? null,
          data: payload.data ?? null,
          conversationId,
          chatCount,
        },
      });
    })(),
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const relativeUrl =
    event.notification.data && typeof event.notification.data.url === 'string' ? event.notification.data.url : '/';
  let targetUrl = relativeUrl;
  try {
    targetUrl = new URL(relativeUrl, self.location.origin).href;
  } catch {
    targetUrl = `${self.location.origin}/`;
  }

  event.waitUntil(
    (async () => {
      const windowClients = await self.clients.matchAll({
        type: 'window',
        includeUncontrolled: true,
      });
      const sameOriginClients = windowClients.filter((client) => {
        try {
          return new URL(client.url).origin === self.location.origin;
        } catch {
          return false;
        }
      });

      if (sameOriginClients.length > 0) {
        const client = sameOriginClients[0];
        try {
          await client.focus();
        } catch {
          // focus can fail if the browser restricts it; navigation still happens.
        }
        if ('navigate' in client && typeof client.navigate === 'function') {
          try {
            await client.navigate(targetUrl);
            return;
          } catch {
            // fall through to postMessage/navigation below
          }
        }
        client.postMessage({ type: 'KH_NOTIFICATION_CLICK', url: relativeUrl });
        return;
      }

      if (typeof self.clients.openWindow === 'function') {
        await self.clients.openWindow(targetUrl);
      }
    })(),
  );
});
