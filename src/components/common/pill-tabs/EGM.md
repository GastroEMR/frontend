# pill-tabs

## Purpose
Exclusive tab group built on MUI ToggleButtonGroup with two looks (`track`, `segmented`).

## Interface
- `PillTabs<T extends string>({value, options, onChange, ariaLabel?, variant='track'})` and type `PillTabOption<T> {value, label}` [pill-tabs.tsx:PillTabs; index.ts].
- `PillTabsVariant` ('track'|'segmented') exported from pill-tabs.tsx but not the barrel [pill-tabs.tsx:PillTabsVariant].

## Invariants
- Exclusive: clicking the selected tab yields a falsy value and is ignored, so `onChange` never receives null [pill-tabs.tsx:PillTabs].
- `flexShrink: 0` so a flex parent cannot clip tabs (keeps EdgeScroller chevrons working) [pill-tabs.tsx:TRACK_SX, SEGMENTED_SX].
- `track` caps itself at `maxWidth: 100%` (scrolls itself when unwrapped); a direct child of EdgeScroller has the cap lifted so the scroller overflows instead [edge-scroller.tsx].
- Selected state is the `.Mui-selected` class (EdgeScroller relies on it to scroll the active tab into view) [pill-tabs.tsx].

## Side Effects
None.

## Test command
npm test
