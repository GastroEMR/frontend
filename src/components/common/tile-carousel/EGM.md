# tile-carousel

## Purpose
Row of tiles that becomes a swipeable track with dot indicators when it overflows.

## Interface
- `TileCarousel(BoxProps)` default; `sx` styles the track, other props go on the wrapper [tile-carousel.tsx:TileCarousel]
- `activeSlide(scrollLeft, maxScroll, count)` [active-slide.ts:activeSlide]
- Styles `carouselSx`, `carouselDotsSx`, `carouselDotSx(active)` [tile-carousel-styles.ts]

## Invariants
- Dots show only when `scrollWidth - clientWidth > 1` [tile-carousel.tsx:sync]
- `activeSlide` is 0 when not scrollable or count <= 1; otherwise clamped to 0..count-1, last dot at scroll end [active-slide.ts:activeSlide]
- Dot buttons carry `aria-label` "Show tile i of n" and `aria-current` on the active one [tile-carousel.tsx:TileCarousel]
- Meant to pair with `tileSliderSx` from stat-tiles [tile-carousel.tsx]

## Side Effects
- ResizeObserver on the track, disconnected on cleanup [tile-carousel.tsx:TileCarousel]
- Dot click smooth-scrolls the tile into view [tile-carousel.tsx:goTo]

## Test command
npm test
