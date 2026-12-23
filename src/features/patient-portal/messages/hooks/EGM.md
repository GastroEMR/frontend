# hooks

## Overview
All SDK access for the Messages section. `usePatientMessages` drives the two-pane screen (list, filters, selected thread from the URL, history paging, live socket refresh, auto mark-read, send, start thread); smaller hooks serve the dashboard card, the sidebar unread total and the care-team picker.

## Interface
- [use-patient-messages.ts:usePatientMessages] Takes `{ onError }`; returns threads, filter state/toggles, `selectedId`/`select`, selected name/avatar, `detail`, `rows`, paging (`hasMore`, `loadingOlder`, `loadOlder`), `send`, `startThread` and their pending flags.
- [use-patient-messages.ts:useRecentConversations] Latest conversations (default 3) with loading/error flags.
- [use-patient-messages.ts:useUnreadMessagesTotal] Sum of `unread_count` over all conversations.
- [use-patient-messages.ts:useCareTeam] Care-team people for the picker, filtered by search.

## Invariants
- Selection lives in the `thread` URL search param and changes use `replace`; nothing is selected automatically. [use-patient-messages.ts:usePatientMessages]
- Search is trimmed and debounced 500 ms; only non-empty search and true urgent/unread flags are sent. [use-patient-messages.ts:usePatientMessages]
- A thread is marked read at most once per distinct detail object, and only when it has unread messages or an urgent flag. [use-patient-messages.ts:usePatientMessages]
- `send` ignores empty (trimmed) text or no selection, sends a generated `client_msg_id`, and rethrows after reporting an error. [use-patient-messages.ts:usePatientMessages]
- `startThread` rethrows after reporting an error. [use-patient-messages.ts:usePatientMessages]
- Older history is cached per thread id; `hasMore` falls back to the detail's `has_more` until a cursor exists, and a null cursor ends paging. [use-patient-messages.ts:usePatientMessages]
- The detail is used only when its id equals the selected id. [use-patient-messages.ts:usePatientMessages]
- The unread total and recent-conversations hooks share one unfiltered list query and refetch on every mount. [use-patient-messages.ts:useLiveConversations]
- Care-team query runs only when `enabled`. [use-patient-messages.ts:useCareTeam]

## Side Effects
- GET conversation list (60 s refetch interval), conversation detail, care team, older history. [use-patient-messages.ts:usePatientMessages] [use-patient-messages.ts:useCareTeam]
- POST mark-read, then invalidates all message-list queries and all notification queries and refetches detail. [use-patient-messages.ts:usePatientMessages]
- POST send message; POST create conversation, then selects it and refetches the list. [use-patient-messages.ts:usePatientMessages]
- Chat socket subscription refetching list/detail on message, read, conversation-updated and reconnect events. [use-patient-messages.ts:usePatientMessages] [use-patient-messages.ts:useLiveConversations]
- Updates the URL search params. [use-patient-messages.ts:usePatientMessages]
- Calls `onError` with API error text on history, send and start-thread failures. [use-patient-messages.ts:usePatientMessages]

## Verification
- Run `npm test` from frontend/.
