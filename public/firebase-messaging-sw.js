/* global self, clients */
/* Service worker for Firebase Cloud Messaging (FCM) background Web Push notifications. */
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

const parsePushPayload = (event) => {
  if (!event.data) return {};
  try {
    const raw = event.data.json();
    // FCM wraps data-only payloads inside raw.data and may also include raw.notification.
    const data = raw && typeof raw.data === 'object' && raw.data !== null ? raw.data : {};
    const notification =
      raw && typeof raw.notification === 'object' && raw.notification !== null ? raw.notification : {};
    return {
      title: data.title || notification.title || raw.title || 'khsocial',
      body: data.body || notification.body || raw.body || 'You have a new notification on khsocial.',
      url: data.url || (raw.fcmOptions && raw.fcmOptions.link) || raw.url || '/',
      icon: data.icon || notification.icon || data.senderAvatar || raw.icon || DEFAULT_ICON,
      badge: data.badge || raw.badge || DEFAULT_BADGE,
      tag: data.tag || raw.tag || null,
      type: data.type || raw.type || null,
      notificationId: data.notificationId ?? raw.notificationId ?? null,
      conversationId: data.conversationId ?? raw.conversationId ?? null,
      data,
    };
  } catch {
    try {
      return { body: event.data.text() };
    } catch {
      return {};
    }
  }
};

self.addEventListener('push', (event) => {
  const payload = parsePushPayload(event);
  const title = typeof payload.title === 'string' && payload.title.trim() ? payload.title : 'khsocial';
  const body =
    typeof payload.body === 'string' && payload.body.trim()
      ? payload.body
      : 'You have a new notification on khsocial.';
  const url = typeof payload.url === 'string' && payload.url ? payload.url : '/';
  const rawNotificationId = payload.notificationId;
  const notificationId =
    rawNotificationId !== null && rawNotificationId !== undefined && rawNotificationId !== ''
      ? Number(rawNotificationId) || rawNotificationId
      : null;
  const isChat = payload.type === 'CHAT_MESSAGE';
  const conversationId = payload.conversationId ?? null;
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
      const focusedClient = windowClients.find(
        (client) => client.focused && client.visibilityState === 'visible',
      );

      // While the app is focused, the in-app STOMP notification (toast + badge)
      // handles display to prevent duplicate popups across open tabs.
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
          // Best-effort grouping.
        }
      }

      await self.registration.showNotification(title, {
        body: displayBody,
        icon: payload.icon || DEFAULT_ICON,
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
    event.notification.data && typeof event.notification.data.url === 'string'
      ? event.notification.data.url
      : '/';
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
          // Focus may be restricted by browser policies.
        }
        if ('navigate' in client && typeof client.navigate === 'function') {
          try {
            await client.navigate(targetUrl);
            return;
          } catch {
            // Fall back to SPA postMessage routing.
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
