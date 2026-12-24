# communication/pages

## Overview
The Chat page wiring conversations to the chat API and live socket, and the Voicemail page (sample data).

## Interface
- `ChatPage` default export [chat-page.tsx:ChatPage].
- `VoicemailPage` default export; the open message is in the URL (`message` param) [voicemail-page.tsx:VoicemailPage].

## Invariants
- Thread and filters live in the URL (`thread`, `filter` params) [chat-page.tsx:ChatPage].
- Conversation list polls every 60s and keeps previous rows while loading [chat-page.tsx: refetchInterval 60_000, keepPreviousData].
- An open thread is marked read once per detail object when `unread_count > 0` or `has_urgent`, to avoid a read/refetch loop [chat-page.tsx: needsRead/markedRef].
- Sending goes over REST with a pending bubble that becomes Failed on error [chat-page.tsx: toPendingItem].

## Side Effects
- API: `useChatConversationsList/Retrieve/Create/MarkRead`, `useChatMessagesCreate`, `useChatGroupsCreate/Update/Destroy`, `useMessageRecipientsList` [chat-page.tsx].
- WebSocket via `useChatSocket` [chat-page.tsx].
- Invalidates conversation list query; `navigate` to `/patients/:uuid` [chat-page.tsx].

## Verification
- Run: `npm test`
