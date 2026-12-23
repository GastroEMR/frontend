# communication/data

## Overview
View-model types and URL-filter helpers for the Chat page.

## Interface
- `ChatTab`, `ChatMessageStatus`, `ChatMessageItem`, `ChatConversation` [chat-types.ts].
- `CHAT_FILTERS`, `ChatFilter`, `toggleChatFilter`, `chatFiltersFromUrl`, `chatFilterParams` [chat-filters.ts].

## Invariants
- `chatFiltersFromUrl` ignores unknown `filter` values and matches lowercase option names [chat-filters.ts:chatFiltersFromUrl].
- `ChatConversation.tab` excludes `'all'` [chat-types.ts:ChatConversation].
- `chatFilterParams` emits `urgent`/`unread` only for selected filters [chat-filters.ts:chatFilterParams].

## Side Effects
- None

## Verification
- Run: `npm test`
