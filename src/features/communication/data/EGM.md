# communication/data

## Overview
View-model types and URL-filter helpers for the Chat page, and the sample voicemails.

## Interface
- `ChatTab`, `ChatMessageStatus`, `ChatMessageItem`, `ChatConversation` [chat-types.ts].
- `CHAT_FILTERS`, `ChatFilter`, `toggleChatFilter`, `chatFiltersFromUrl`, `chatFilterParams` [chat-filters.ts].
- `SAMPLE_VOICEMAILS`, `CATEGORY`, `CLINICIAN`, `BACKUP`, `BACKUP_AFTER` [voicemail-data.ts]. A sample with the action `lead` is also a row in the dummy leads.

## Invariants
- `chatFiltersFromUrl` ignores unknown `filter` values and matches lowercase option names [chat-filters.ts:chatFiltersFromUrl].
- `ChatConversation.tab` excludes `'all'` [chat-types.ts:ChatConversation].
- `chatFilterParams` emits `urgent`/`unread` only for selected filters [chat-filters.ts:chatFilterParams].

## Side Effects
- None

## Verification
- Run: `npm test`
