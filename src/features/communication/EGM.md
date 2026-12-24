# communication

## Overview
Communications feature. Chat is routed, and Voicemail on the dummy data only (a design of the voicemail agent, no API); email/fax/SMS constants and types remain for unrouted pages.

## Interface
- `communicationRoutes`, `conversationName`, `listTimestamp` [index.ts].
- `/communications` redirects to `/communications/chat` [routes.tsx:communicationRoutes].
- `/communications/voicemail` exists only when `HAS_VOICEMAIL` [routes.tsx, hooks/use-voicemail.ts].
- `useVoicemail`, `voicemailStatus`, `voicemailHistory`, `textFor`, `sendSteps`, `inOrder` [hooks/use-voicemail.ts]; `usePlayback`, `lengthOf` [hooks/use-playback.ts].
- `MESSAGE_FILTERS`, `EMAIL_FILTERS`, `COMPOSE_MAX_LENGTH` (160), `HIDDEN_SCROLLBARS` [constants.ts].
- Types `CommunicationAudience`, `ConversationInfoCard`, `ChatMessage`, `MessageThread`, `ComposeRecipient` [types.ts].

## Invariants
- `conversationName` uses the subject for GROUP, else participant name [conversation-labels.ts:conversationName].
- `listTimestamp` shows time for today, `DD MMM` otherwise, empty for null [conversation-labels.ts].
- Chat and Voicemail pages are lazy loaded [routes.tsx].
- An urgent voicemail stays on top until someone has reached the caller, and never gets a text [hooks/use-voicemail.ts:inOrder, voicemailStatus].
- What staff do to a voicemail is kept in memory only; a refresh starts over [hooks/use-voicemail.ts:kept].

## Side Effects
- `usePlayback` reads sample messages with the browser's voice, which may be an online one: never for real messages [hooks/use-playback.ts].

## Subdirectories
- [components](./components/EGM.md), [data](./data/EGM.md), [pages](./pages/EGM.md)

## Verification
- Run: `npm test`
