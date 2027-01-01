# KH Social Web

Frontend for KH Social, built with React, Vite, and Bun.

## Getting Started

```bash
bun install
cp .env.example .env
bun run dev
```

## Build

```bash
bun run build
bun run preview
```

## Environment Variables

```bash
VITE_API_URL=https://khmer-social-api.onrender.com/api/v1
VITE_SITE_URL=https://your-domain.com
VITE_YOUTUBE_API_KEY=your_youtube_data_api_key
```

LiveKit calling requires **no** frontend environment variables. The backend issues a signed
LiveKit join token and returns the client URL from `POST /api/v1/calls/{callId}/token`.
Never place `LIVEKIT_URL`, `LIVEKIT_API_KEY`, or `LIVEKIT_API_SECRET` in frontend `.env` files.

## Features

- **SEO:** page titles, social previews, sitemap, and PWA icons.
- **Media uploads:** images are compressed in the browser and stored on Cloudinary.
- **Story music:** search and play YouTube music in stories.
- **Notifications:** navbar bell with real-time unread badge, dropdown with avatars/icons, mark-read and mark-all-read, friend-request actions, per-conversation mute controls in chat, and a notification settings page at `/settings/notifications`. Chat notifications include the sender name/avatar, a short message preview, and open `/messages/{conversationId}` (the `/chats/{conversationId}` route remains available).
- **Web Push:** service worker (`public/sw.js`) for background browser notifications when the site is closed, grouped chat notifications with sender icons, multi-device subscriptions with device names, explicit permission opt-in, and logout cleanup. The VAPID public key is fetched from the backend (`GET /notifications/push/public-key`); the VAPID private key must never be placed in frontend env files.
- **Cross-tab sync:** STOMP updates plus BroadcastChannel/localStorage coordination keep tabs and devices in sync for notifications, read state, conversation mute state, and unread chat counts. Only one tab shows a toast popup for a notification, and chat alerts are suppressed while the receiver has that conversation open and visible.
- **Calls:** 1-to-1 and group audio/video calls powered by LiveKit (`livekit-client`), with a global incoming-call prompt over STOMP (`/user/queue/call-events`), call history and group-call creation at `/calls`, in-call mute, camera toggle, screen sharing, participant list, host removal, invite friends, token refresh/rejoin handling, and call buttons in direct chat and friend profiles. Incoming calls ring with accept/decline controls; call pages live at `/calls/:callId`.

## Calls Setup

- Add the LiveKit credentials (`LIVEKIT_URL`, `LIVEKIT_API_KEY`, `LIVEKIT_API_SECRET`) only to the **backend** environment (see backend `.env.example`).
- Ensure the backend API URL is set in `VITE_API_URL`; the call UI uses the existing REST API and STOMP `/ws` connection.
- In the LiveKit dashboard, point the webhook to `https://<your-api-host>/api/v1/calls/livekit/webhook` so room/participant lifecycle events stay in sync.

## Upload Limits

| File        | Max size |
| ----------- | -------- |
| Avatar      | 5 MB     |
| Post image  | 10 MB    |
| Story image | 10 MB    |
| Story audio | 10 MB    |
| Video       | 100 MB   |

Each post allows up to 10 files and 100 MB in total.

## Notifications Setup

- Browser push requires a secure context (HTTPS in production, `localhost` in development) and an up-to-date browser with Service Worker, Push API, and Notifications API support.
- The frontend automatically registers `/sw.js` and asks for notification permission only when the user clicks **Enable notifications on this device** in notification settings.
- Notification preferences control in-app and push delivery separately per notification type; defaults are enabled.
- The backend must have `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, and optionally `VAPID_SUBJECT` configured (see backend `.env.example`). No `VITE_*` VAPID variable is needed on the frontend.
- Message notifications respect the `Private messages` preference and per-conversation mute setting. While a conversation is open and visible, duplicate chat alerts are suppressed; when the app is focused elsewhere, real-time STOMP notifications appear in-app, and when the app is in the background or closed the service worker displays the grouped system notification. Clicking a chat notification opens `/messages/{conversationId}`; other notifications open the relevant post or profile page.
- Unread chat counts stay synchronized across open tabs/devices via `UNREAD_SYNC` STOMP events and refresh when the tab regains focus.

## Notes

- Enable **YouTube Data API v3** and restrict the key to your domain.
- If you change the domain, update `public/robots.txt` and `public/sitemap.xml`.
- Social apps only show the default preview, because the app is rendered in the browser.
