# components

## Overview
Presentational pieces of the Messages screen: the searchable, filterable thread list (vertical rows at every width), the thread pane with a scrolling log and history paging, message bubbles, the composer, and the care-team picker dialog.

## Interface
- [thread-list.tsx:default] `ThreadList`, search, Urgent/Unread chips, loading/error/empty states, rows.
- [thread-pane.tsx:default] `ThreadPane`, header, log with day separators, composer, empty/error state.
- [message-bubble.tsx:default] `MessageBubble`, props `message`, `run`.
- [message-composer.tsx:default] `MessageComposer`, props `onSend`, `disabled`, `sending`.
- [new-message-dialog.tsx:default] `NewMessageDialog`, props `open`, `onClose`, `onPick`, `starting`.

## Invariants
- Composer sends only non-blank text when not disabled or sending; Enter sends, Shift+Enter inserts a newline; text and the urgent flag clear only after `onSend` resolves. [message-composer.tsx:MessageComposer]
- The thread pane shows the empty state when nothing is selected or on error; the composer is disabled when locked or loading. [thread-pane.tsx:ThreadPane]
- Pane scroll pins to the bottom on thread change or row-count change, except after loading older messages, when the distance from the bottom is restored. [thread-pane.tsx:ThreadPane]
- Older history loads when scrolled within 80 px of the top, not while loading and only if more exists. [thread-pane.tsx:ThreadPane]
- The list renders one `ThreadRow` per thread at every width. The empty state with active filters offers "Clear filters". [thread-list.tsx:ThreadList]
- Only threads with `has_urgent` show the urgent bell; unread badges show only when `unread_count > 0`. [thread-list.tsx:ThreadRow]
- Own messages align right with a seen tick (`done_all` when `read_count > 0`, else `done`); others align left with the sender name on the first bubble of a run. [message-bubble.tsx:MessageBubble]
- Picking a person does nothing while `starting`; the dialog closes on success and stays open on failure. [new-message-dialog.tsx:NewMessageDialog]

## Side Effects
- Care-team query via `useCareTeam` (only while open), search debounced 500 ms. [new-message-dialog.tsx:NewMessageDialog]
- Sets log `scrollTop` in a layout effect and calls `onLoadOlder` on scroll. [thread-pane.tsx:ThreadPane]
- Calls the `onSend`, `onSelect`, `onToggle*`, `onClearFilters`, `onPick`, `onClose` props. [message-composer.tsx:MessageComposer] [thread-list.tsx:ThreadList] [new-message-dialog.tsx:NewMessageDialog]

## Verification
- Run `npm test` from frontend/.
