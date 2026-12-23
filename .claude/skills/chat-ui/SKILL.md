---
name: chat-ui
description: Chat screen layout, components and browser verification. Use when changing anything under features/communication/components/ or the Chat page's tabs, list, thread, composer or group drawer.
---

# Chat UI

Read `ui-styling` first; this is only what is specific to chat.

## Component map (`src/features/communication/components/`)

- `chat-list.tsx` — search box, the filter menu (Urgent / Unread — multi-select, each toggles on its own; they map to `?urgent=true` / `?unread=true` and live in the page URL as `?filter=urgent&filter=unread` so a refresh keeps them — helpers in `data/chat-filters.ts`), then rows: name, role chip (`RoleChip`, muted), member count, urgent bell (`hasUrgent`), timestamp, preview, unread badge.
- `chat-header.tsx` — name + role chip, MRN/DOB/phone/email, member avatars, profile / members buttons.
- `chat-conversation.tsx` + `chat-bubble.tsx` — thread with day separators, "load older"; bubbles show author, role tag and read count in groups, a bell when `isUrgent`, and on every outgoing bubble (1:1 and group) a status tick from the server's `status`: one grey tick = Sent, two grey = Delivered, two green = Read (a group needs every member). Refetched on `message.delivered` / `message.read`. A send not yet confirmed shows a clock (Sending); a failed POST shows Failed + Retry, which re-posts the same `client_msg_id`.
- `chat-composer.tsx` — draft state is local, so `ChatConversation` is keyed by conversation id to reset it; the bell toggle sends the next message with `is_urgent` and clears itself.
- `new-chat-popover.tsx`, `new-group-popover.tsx` — pickers over `useMessageRecipientsList`. New Group has no type select: a group holds providers, staff and patients in any mix (the server derives the type), and a patient row carries a muted "Patient" chip in both pickers.
- `group-members-drawer.tsx` — members list (Admin chip for the creator, "Patient" for a patient, else the `job_role`), rename, add/remove, delete; every action gated by `is_owner`. Creating a group toasts "Group created successfully." like rename / add / remove.
- `conversation-info-cards.tsx` — the patient cards above a thread (no endpoint yet; always empty).
- `role-chip.tsx` — the pill after a name (a clinician's `job_role.name`, the drawer's Admin marker, "Patient" in pickers and the members list); bubbles tag the sender in groups only.
- Tabs: All (no filters — every thread) / Patients / Clinicians / Groups. A row's `tab` is derived from the row (`GROUP`, or the other side's `person_type`), never from the selected tab.

## Behaviours that must survive edits

- Opening a thread with unread marks it read; a `message.new` for the open thread marks it read too.
- Auto-scroll on a new message unless the user scrolled up for "load older".
- Owner-only group actions; the creator cannot be removed.
- No typing indicator (removed on request) — don't reintroduce `typing.*` events without asking.
- Under `md` the list card and the thread card are one screen each (`showThread` in `chat-page.tsx`); the header's back arrow (`onBack`) returns to the list. Popovers cap at `calc(100vw - 32px)`.

## Styling

- Only `palette.*` tokens with real shade keys (`['10']`, not `['01']`).
- `CustomButton` variants are `primary` / `outline` / … — never `secondary`.
- `set-state-in-effect` spots are wrapped in `/* eslint-disable react-hooks/set-state-in-effect */ … enable */`, as in `schedule/components/appointment-calendar.tsx`.

## Routes

`/communications` → `/communications/chat` only (`routes.tsx`). The email/fax/SMS pages stay on disk, unrouted, and the ones whose deps don't exist here are listed in `tsconfig.app.json` `exclude` — don't import them from `routes.tsx`.

## Verification

Two practice users, one in a private window, at `http://provider.localhost:5173` (backend `runserver` must print `Starting ASGI/Daphne`). DevTools → Network → WS shows `101` on `/ws/notifications/` and `/ws/chat/<uuid>/`. Send from one window: the other shows it instantly with the thread open, the list badge updates via `conversation.updated`, opening clears it. Groups: New Group → rename / add / remove / delete; a non-owner sees no actions. DevTools offline → online: the hook reconnects and refetches both queries.
