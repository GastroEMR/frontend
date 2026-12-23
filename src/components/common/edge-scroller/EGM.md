# edge-scroller

## Purpose
Horizontally scrolling container that shows fading chevron buttons on whichever side has hidden content.

## Interface
- `EdgeScroller` (default in edge-scroller.tsx; re-exported by name) and type `EdgeScrollerProps` [index.ts]. Props: `children`, `sx`, `contentSx`, `arrowsSx`, `fadeColor` (white), `step` (160), `component`, `aria-label` [edge-scroller.tsx:EdgeScrollerProps].

## Invariants
- Left chevron hidden at scrollLeft <= 1; right hidden within 1px of the end; both hidden when nothing overflows [edge-scroller.tsx:update].
- Native scrollbar is hidden [edge-scroller.tsx:EdgeScroller].
- Arrow overlay is `aria-hidden` with `pointer-events: none`; only the button is clickable, labelled "Scroll left/right" [edge-scroller.tsx:EdgeArrow].
- On mount the first `[aria-selected="true"]`, `[aria-pressed="true"]` or `.Mui-selected` child is scrolled into view (nearest) [edge-scroller.tsx:EdgeScroller].

## Side Effects
- Adds a scroll listener and a `ResizeObserver` on the track, cleaned up on unmount [edge-scroller.tsx:EdgeScroller].
- Calls `scrollIntoView` on mount and smooth `scrollBy` on click [edge-scroller.tsx].

## Test command
npm test
