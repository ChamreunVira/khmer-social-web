# AI Context — Khmer Social Web

Quick orientation for AI coding agents working on the frontend.

## Stack

- React 19 + TypeScript + Vite, Bun as package manager
- React Router (`src/app/AppRoute.tsx`)
- Axios wrapper (`src/lib/axios.ts`, base URL `VITE_API_URL` + `/api/v1`)
- STOMP WebSocket via `@stomp/stompjs` (`src/lib/wsUrl.ts`)
- Tailwind-based theme classes (`bg-page`, `bg-surface`, `bg-subtle`, `text-ink`, `text-muted`, `border-line`, `btn`, `btn-secondary`, `card`) in `src/styles/index.css`
- `livekit-client` for real-time audio/video calls

## Calling Feature

### Security invariant

**Never put `LIVEKIT_URL`, `LIVEKIT_API_KEY`, or `LIVEKIT_API_SECRET` in frontend env files or source.**
The backend returns a short-lived signed LiveKit token and the client `wss://` URL from
`POST /calls/{callId}/token`. `LIVEKIT_*` variables belong only in the backend (`.env.example`).

### Files

| File | Purpose |
|---|---|
| `src/features/calls/types/call.ts` | Call DTO/response/event types. |
| `src/features/calls/api/callService.ts` | Typed REST client for `/calls/*`. |
| `src/features/calls/context/callContext.ts` | Context interface + `useCallContext` hook. |
| `src/features/calls/context/CallContext.tsx` | Global STOMP `/user/queue/call-events` listener, pending incoming calls, accept/reject, start direct/group call, global incoming modal. |
| `src/features/calls/components/IncomingCallModal.tsx` | Global incoming call modal with Accept/Decline. |
| `src/features/calls/components/InviteCallParticipantsModal.tsx` | Host modal to invite friends into an active group call. |
| `src/features/calls/components/NewGroupCallModal.tsx` | Group call creation modal (title, audio/video, friend picker). |
| `src/features/calls/CallPage.tsx` | `/calls/:callId` live call UI using LiveKit (`Room`). |
| `src/features/calls/CallsPage.tsx` | `/calls` call history, callback button, group-call launcher. |

### Routes and entry points

- `/calls` → `CallsPage` (protected)
- `/calls/:callId` → `CallPage` (protected; full-screen dark call shell)
- Chat header links to `/calls` and shows audio/video call buttons for direct conversations.
- `ProfileDetail` shows audio/video call buttons for accepted friends.
- `CallProvider` wraps protected/public routes in `AppRoute.tsx` and renders `IncomingCallModal`
  globally.

### Call flow

1. Caller starts a call (`POST /calls/direct` or `POST /calls/groups`); backend creates the room,
   participants, invitations, and pushes `CALL_INVITATION` over STOMP.
2. Frontend `CallContext` shows incoming modal (sound + Accept/Decline) and falls back to polling
   `GET /calls/invitations/pending` on mount/reconnect.
3. Accepting calls `POST /calls/{id}/accept` and navigates to `/calls/{id}`.
4. `CallPage` loads call details, calls `POST /calls/{id}/token`, connects with
   `room.connect(url, token)`, enables mic (and camera for video calls), and subscribes to tracks.
5. Controls: microphone mute, camera toggle, screen share, participant panel (presence/status),
   host remove participant, invite friends (group calls), leave/end.
6. Token refresh timer re-issues a token before expiry; rejoin button uses a fresh token after
   disconnects; `pagehide` and unmount send a best-effort `POST /calls/{id}/leave` (keepalive fetch).
7. Ended/rejected/cancelled/removed states show an ended screen with links back to history/chats.

### Call UI state notes

- LiveKit `Room` is mutable; `CallPage` uses a `roomVersion` state bump on `RoomEvent`s and computes
  tiles directly on render (not memoized) so track/participant updates appear immediately.
- Participant identities are `user_<userId>`, matching backend LiveKit token identities.
- Local video is mirrored except when showing a screen share; remote audio is attached to hidden
  `<audio>` elements.
- Reuse existing `Avatar`, `VerifiedBadge`, `Navbar`, `BottomNav`, toast, and SEO helpers.

## Validation

- `bun run build` (or `npm run build`) — `tsc -b && vite build`
- `bun run lint` (or `npm run lint`) — ESLint
- No frontend unit-test runner is configured.

## Existing features to avoid breaking

Auth, Home feed, Posts, Stories, Friends, Jobs, Marketplace, Chat/STOMP messaging,
Notifications (in-app + Web Push), Saved posts, Profile editing. The call STOMP connection is a
separate STOMP client on the same `/ws` endpoint and does not replace existing chat/notification
clients.


## Notification & Push Architecture (STOMP + FCM)

Note: This frontend uses **Vite** (`VITE_*` env vars), not Next.js (`NEXT_PUBLIC_*`).

### Files

| File | Purpose |
|---|---|
| `src/features/notifications/utils/firebase.ts` | Centralized single-init Firebase app + Messaging instance (`VITE_FIREBASE_*`). |
| `public/firebase-messaging-sw.js` | Service Worker for background FCM push (`push` + `notificationclick`, avatar icon fallback, chat grouping, foreground dedupe via `KH_PUSH_RECEIVED`). |
| `public/sw.js` | Fallback Service Worker for direct VAPID Web Push when Firebase env vars are absent. |
| `src/features/notifications/utils/push.ts` | Registers the active Service Worker, requests permission **only** on user click, handles FCM token registration/logout cleanup (plus VAPID fallback), and iOS standalone detection. |
| `src/features/notifications/context/NotificationContext.tsx` | Single shared STOMP client per tab (`/user/queue/notifications` and `/user/queue/notification-events`), cross-tab dedupe (`BroadcastChannel` + `localStorage` claims), toast alerts. |
| `src/features/notifications/components/NotificationBell.tsx` | Bell icon, live unread badge, dropdown with relative time, unread highlight, Accept/Reject for friend requests. |
| `src/features/notifications/NotificationSettings.tsx` | Explicit "Enable notifications" button, denied/unsupported states, iPhone/iPad Add-to-Home-Screen hint, per-type In-App & Push toggles. |

### Frontend environment variables (`.env` — never commit)

- `VITE_FIREBASE_API_KEY`
- `VITE_FIREBASE_AUTH_DOMAIN`
- `VITE_FIREBASE_PROJECT_ID`
- `VITE_FIREBASE_STORAGE_BUCKET`
- `VITE_FIREBASE_MESSAGING_SENDER_ID`
- `VITE_FIREBASE_APP_ID`
- `VITE_FIREBASE_MEASUREMENT_ID`
- `VITE_FIREBASE_VAPID_KEY`

**Never** place Firebase Admin service account private keys in any `VITE_*` variable.
