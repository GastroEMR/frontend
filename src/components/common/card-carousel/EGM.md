# card-carousel

## Purpose
Paged card carousel (3/2/1 per page by breakpoint) with arrows, dots and a range label.

## Interface
- `CardCarousel` (default) - props `items: CarouselItem[], focusIndex?, ariaLabel, role?: 'radiogroup'|'group'` [card-carousel.tsx:CardCarousel]
- `CarouselItem` `{key,node}` [card-carousel.tsx]
- `pageCount, pageOf, clampPage, rangeLabel` [carousel-pages.ts]
- Style objects `frameSx, pageSx, arrowSx, footerSx, dotsSx, dotSx, countSx` [card-carousel-styles.ts]

## Invariants
- Page size: 3 at >=md, 2 at >=sm, else 1 [card-carousel.tsx:usePageSize]
- Arrows/dots rendered only when more than one page [card-carousel.tsx]
- Page is clamped to valid range; empty list is one page [carousel-pages.ts:clampPage, pageCount]
- Changing `focusIndex` (>=0) turns to that item's page, derived during render [card-carousel.tsx:seen]
- Range label "a-b of n", "a of n", or "0 of 0" [carousel-pages.ts:rangeLabel]

## Side Effects
None (media queries only)

## Test command
npm test
