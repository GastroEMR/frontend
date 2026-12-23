# communication/components

## Overview
Presentational chat UI: list, header, thread, bubbles, composer, new chat/group popovers, group members drawer.

## Interface
Default exports: `ChatList`, `ChatHeader`, `ChatConversation`, `ChatBubble`, `ChatComposer({onSend(text, urgent)})`, `ContactAvatar`, `ConversationInfoCards`, `RoleChip`, `GroupMembersDrawer`, `NewChatPopover` (plus `NewChatContact`), `NewGroupPopover` (plus `NewGroupContact`) [same-named files].

## Invariants
- Send requires `communications.send_message`; urgent flag requires `communications.mark_urgent` [chat-composer.tsx:ChatComposer].
- Group member add/remove/rename actions are wrapped in `PermissionGate permission="communications.create_group_chat"` [group-members-drawer.tsx:GroupMembersDrawer].
- Components receive data and callbacks via props; API calls live in the page.

## Side Effects
- `ChatConversation` uses `useLayoutEffect` (scroll handling) [chat-conversation.tsx:ChatConversation]; `GroupMembersDrawer` syncs local draft state in effects [group-members-drawer.tsx]. No network calls.

## Verification
- Run: `npm test`
