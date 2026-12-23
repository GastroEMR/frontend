# messages

## Overview
The patient portal's Messages section: 1:1 threads with the care team plus read/reply group threads, shown as a list and a live thread pane, with a New Message picker. The barrel exports only the hooks and label helper that other portal screens need.

## Interface
- [index.ts:useRecentConversations] Re-export of the dashboard card's conversation hook.
- [index.ts:useUnreadMessagesTotal] Re-export of the sidebar unread total hook.
- [index.ts:whenLabel] Re-export of the time label helper.
- Children: [components](./components/EGM.md), [hooks](./hooks/EGM.md), [pages](./pages/EGM.md), [utils](./utils/EGM.md)

## Invariants
None

## Side Effects
None

## Verification
- Run `npm test` from frontend/.
