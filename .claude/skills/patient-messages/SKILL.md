---
name: patient-messages
description: Patient portal Messages screen — the /patient/messages section, its hook, components and socket wiring. Use when touching `src/features/patient-portal/messages/**` or the shared chat transport in `src/hooks/use-chat-socket.ts`.
---

# Patient Messages

Read `patient-portal`, `api-integration` and `ui-styling` first. Backend contract: `backend/docs/patient-portal.md` § Messages (and `backend/docs/chat.md` for the socket events).

## File map (`src/features/patient-portal/messages/`)

- `index.ts` — exports `PatientMessagesPage`.
- `pages/patient-messages-page.tsx` — header (h1 + **New Message**), the two-pane grid, the snackbar.
- `hooks/use-patient-messages.ts` — `usePatientMessages({ onError })` and `useCareTeam(search, enabled)`. **The only file in the section that imports the SDK** (`src/sdk/patient-portal-messages.ts`).
- `components/thread-list.tsx` — search + inert filter button + the Urgent / Unread chips + rows (skeleton / error / empty states).
- `components/thread-pane.tsx` — head, `role="log"`, scroll pinning + load-older-at-top, composer; empty state when nothing is selected.
- `components/message-bubble.tsx` — one log row (side, name-over-run, bell, time, seen tick).
- `components/message-composer.tsx` — field, bell toggle, inert mic / attach / help-me-write, Send.
- `components/new-message-dialog.tsx` — care-team picker.
- `utils/thread-format.ts` (+ `.test.ts`) — `logRows()`, `whenLabel()`, `nameParts()`.

Shared transport, not portal-owned: `src/hooks/use-chat-socket.ts` (the socket hook) and `src/lib/chat.ts` (`clientMessageId()`). The portal never imports from `features/communication`.

## Data flow

1. `usePatientPortalMessagesList({search, urgent, unread})` — 60 s `refetchInterval`, `keepPreviousData`.
2. Selection = the URL: `?thread=<uuid>` via `useSearchParams`; `select(id)` replaces it. An unknown id 404s on the detail → the pane shows "Select a conversation", the list is untouched. **No auto-open** — opening marks read.
3. `usePatientPortalMessagesRetrieve(uuid)` (enabled when selected) carries the latest page; the mark-read effect fires whenever `unread_count > 0 || has_urgent` (`markingRef` guard), then refetches list + detail.
4. Older history: `patientPortalMessagesHistory(uuid, { before })` (the plain function), `olderById` / `cursorById` per thread.
5. Send = REST `usePatientPortalMessagesSend` with a fresh `clientMessageId()`; the socket echo refetches, `onSuccess` refetches only when the socket is down. Errors → `onError(getApiErrorMessage(...))`; the composer keeps the draft on failure.
6. New Message → `useCareTeam` → `usePatientPortalMessagesCreate` → `select(res.data.id)` → `list.refetch()`.

## Socket contract

- `/ws/notifications/` always, `/ws/chat/<uuid>/` while a thread is open. Auth is the `dakota_access` cookie on the same-origin handshake locally (Vite proxies `/ws`); deployed it goes to the API host with `?token=`.
- `message.new` → refetch detail (if open) + list; `message.read` → refetch detail; `conversation.updated` → refetch list (+ detail if open), **ignored for ids not in the list** (a legacy group nudge); `onReconnect` → both (detail only when open).
- `4404` is fatal (no retry), `4401` retries slowly (the REST client refreshes the token).

## Rules

- Patients see 1:1 threads plus the groups a practice user added them to. A group is read / reply only — no create, rename or member management in the portal. `threadIdentity()` names a group by its `subject` (never a member) in the list, tabs and pane head; bubbles already show each sender's name.
- Render from SDK types (`PortalConversation`, `ChatMessage`, `PortalCareTeam`); no view mappers.
- The URL is the selection; nothing opens on its own.
- Urgent / Unread chips are independent toggles (`aria-pressed`), unlike the provider's one-at-a-time pills.
- `palette.*` tokens + `MaterialSymbol` only. Adding an icon edits `index.html` `icon_names` **and** the `MaterialSymbolName` union.
- Loading = shaped skeletons; error = `ListEmptyState`.
- Tests are `*.test.ts` on `utils/` (vitest never runs `.test.tsx`).
- `is_locked` disables the composer.

## Verification (two browsers)

Backend `runserver` printing `Starting ASGI/Daphne`; clinician at `provider.localhost:5173/communications/chat`, patient at `patient.localhost:5173/patient/messages`.

1. New Message → pick the clinician → thread opens, URL gets `?thread=<uuid>`; Network → WS shows `101` on both sockets.
2. Clinician sends → patient log updates live, newest in view; badge clears; the clinician's bubble turns `done_all`.
3. Patient bell + send → clinician sees the red bell; patient's tick `done` → `done_all` once read.
4. Two clinician messages collapse into a run; a patient reply breaks it; a next-day reply shows the name under a day separator.
5. Thread closed, clinician sends urgent → row badge; Urgent / Unread chips filter to it; opening clears; the emptied filter shows "No conversations match those filters."
6. `?thread=<bad-uuid>` → "Select a conversation", list intact. Clinician's New Group lists patients ("Patient" chip); a patient added to a group sees it by its name and can reply.
7. 360px and tablet (< 900px): list only, as vertical rows; tapping a row shows the thread alone, the back arrow returns to the list, no page scrollbar either way; Enter sends; DevTools offline → online reconnects and refetches.
