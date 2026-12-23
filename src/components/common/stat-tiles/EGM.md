# stat-tiles

## Purpose
Row/grid of KPI tiles (label, value, icon, tone), optionally links, optionally a swipeable carousel on small screens.

## Interface
- `StatTiles({ tiles, columns?, valueFontSize?, dense?, slider? })` default [stat-tiles.tsx:StatTiles]
- `StatTile` interface `{ label, value, icon: MaterialSymbolName, tone, to?, meta?, info? }` [stat-tiles.tsx:StatTile]
- `StatTone` ('brand'|'info'|'warning'|'neutral'|'critical') [stat-tiles-styles.ts]
- `tileSliderSx(columns)`, `statGridSx(columns=4, slider)`, tile/label/value/icon sx [stat-tiles-styles.ts]

## Invariants
- Tile `label` is the React key, so labels must be unique [stat-tiles.tsx:StatTiles]
- A tile with `to` renders as a router `Link` with a chevron; otherwise a `div` [stat-tiles.tsx:StatTiles]
- `info: { label, onClick }` puts a small "i" button beside the label (opens the entries behind the figure); hidden in print [stat-tiles.tsx:StatTiles]
- `slider` wraps in `TileCarousel`; below `md` one swipe row, from `md` a grid; print is flat [stat-tiles-styles.ts:tileSliderSx]
- Default 4 columns; 1 column collapses to a single track on mobile [stat-tiles-styles.ts:statGridSx]
- `dense` defaults value font to 20 and shrinks icon [stat-tiles.tsx:StatTiles]

## Side Effects
- None (links navigate via react-router)

## Test command
npm test

## Related
- Uses [../tile-carousel/EGM.md](../tile-carousel/EGM.md) and [../material-symbol/EGM.md](../material-symbol/EGM.md)
