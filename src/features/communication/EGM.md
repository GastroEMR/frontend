# communication

## Overview
Communications feature. Only Chat is routed; email/fax/SMS constants and types remain for unrouted pages.

## Interface
- `communicationRoutes`, `conversationName`, `listTimestamp` [index.ts].
- `/communications` redirects to `/communications/chat` [routes.tsx:communicationRoutes].
- `MESSAGE_FILTERS`, `EMAIL_FILTERS`, `COMPOSE_MAX_LENGTH` (160), `HIDDEN_SCROLLBARS` [constants.ts].
- Types `CommunicationAudience`, `ConversationInfoCard`, `ChatMessage`, `MessageThread`, `ComposeRecipient` [types.ts].

## Invariants
- `conversationName` uses the subject for GROUP, else participant name [conversation-labels.ts:conversationName].
- `listTimestamp` shows time for today, `DD MMM` otherwise, empty for null [conversation-labels.ts].
- Chat page is lazy loaded [routes.tsx].

## Side Effects
- None at this level; see pages.

## Subdirectories
- [components](./components/EGM.md), [data](./data/EGM.md), [pages](./pages/EGM.md)

## Verification
- Run: `npm test`
