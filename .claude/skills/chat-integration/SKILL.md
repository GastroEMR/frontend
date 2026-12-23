---
name: chat-integration
description: Wiring the Chat page to the API and sockets. Use when touching features/communication/pages/chat-page.tsx, src/hooks/use-chat-socket.ts, chat mutations, or after regenerating the SDK for chat.
---

# Chat integration

Read `api-integration` first; this is only what is specific to chat. Backend flow + event catalogue: `backend/docs/chat.md`.

## Data

- Everything goes through `src/sdk/chat.ts` (`useChatConversationsList`, `useChatConversationsCreate`, `useChatConversationsRetrieve`, `chatMessagesList`, `useChatMessagesCreate`, `useChatConversationsMarkRead`, `useChatGroupsCreate`, `useChatGroupsUpdate`, `useChatGroupsDestroy`, `useChatGroupsMembersAdd`, `useChatGroupsMembersRemove`) and `src/sdk/message.ts` (`useMessageRecipientsList`), with types from `src/sdk/schemas` (`ChatConversation`, `ChatMessage`, `ConversationParticipant`, `Recipient`). Missing → `npm run sdk:gen`. Never hand-edit `src/sdk/`.
- Groups take anyone who uses either portal (providers, staff, patients): the create sends no `group_type` (the server derives it from the members) and both member pickers ask the directory with no `audience`; `toGroupContact` tags a patient row (`isPatient`). The patient portal has its own SDK file (`patient-portal-messages.ts`) and its own hook — see the `patient-messages` skill.
- Detail routes take `uuid` (`{ uuid, data }` on the mutations, `chatMessagesList(uuid, { before })`), including messages and read.
- Row mappers live in `chat-page.tsx` (`toChatView`, `toMessageItem`) onto `data/chat-types.ts`: `id` = conversation uuid, `personUuid` = `participant.person.uuid` (a **user** uuid — what `recipient_id` and `member_ids` take), `patientUuid` = `participant.patient_uuid` (the chart route `/patients/:uuid`), `unread` = `unread_count`.
- The list never embeds messages; the detail (`useChatConversationsRetrieve`) carries the latest page, `chatMessagesList(uuid, { before })` pages older ones (`next_before` → `before`).

## Sockets (`src/hooks/use-chat-socket.ts`)

Shared with the patient portal, so it lives in `src/hooks/`, not the feature. `clientMessageId()` is in `src/lib/chat.ts` for the same reason.

- URLs `/ws/notifications/` (always) and `/ws/chat/<uuid>/` (the open thread). Locally (empty `VITE_API_BASE_URL`) auth is the `dakota_access` cookie on the same-origin handshake; Vite proxies `/ws` → `ws://127.0.0.1:8000` with `ws: true` (`vite.config.ts`). Deployed, `socketUrl` targets the API host and sends `?token=` (Firebase Hosting cannot proxy sockets).
- Event → action: `message.new` → refetch detail (+ `markRead` if `!is_mine` and the thread is open, else refetch list); `conversation.updated` → refetch list; `message.read` / `message.delivered` → refetch detail when it is the open thread (drives the status tick); `onReconnect` → refetch both (detail only when a thread is open). `4404` is fatal (no retry); `4401` retries at the max backoff because the REST client refreshes the token on its own.
- Sending stays on REST with a fresh `client_msg_id` (`clientMessageId()`). `handleSend` adds a `PendingSend` (shown as a Sending bubble), `postMessage` posts it with `mutateAsync` (per-call `mutate` callbacks only fire for the last call), refetches, then drops it; a failure marks it Failed and Retry re-posts the same `client_msg_id`, which the server dedupes.
- Adding a server event = one `case` in `handleThreadEvent` / `handleNotificationEvent` + a handler in `ChatSocketHandlers`.

## Rules

- No data polling except the 60 s `refetchInterval` on the conversations list (the half-open-socket safety net). Never add `setInterval` fetches.
- Errors through `describeApiError` (`src/lib/api-error.ts`) — `ChatError.detail` is in the body; `apiErrorCode` gives the `code`.
- Search inputs debounce with `useDebouncedValue` (`src/hooks/use-debounced-value.ts`), not `use-debounce`.
