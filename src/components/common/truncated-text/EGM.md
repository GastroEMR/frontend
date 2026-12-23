# truncated-text

## Purpose
One-line ellipsis-clipped text that shows the full value in a tooltip only when actually clipped.

## Interface
- Default `TruncatedText({ text, sx? })`, type `TruncatedTextProps` [truncated-text.tsx:TruncatedText]

## Invariants
- Overflow is measured (`scrollWidth > clientWidth`) on mouse enter and focus, not via ResizeObserver [truncated-text.tsx:measure].
- Tooltip title is '' when not overflowing, so no tooltip renders [truncated-text.tsx:TruncatedText].
- Clipping styles (overflow hidden, ellipsis, nowrap, maxWidth 100%) override caller `sx` [truncated-text.tsx:TruncatedText].

## Side Effects
None (reads layout on hover/focus only).

## Test command
npm test
