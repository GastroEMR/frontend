# action-menu

## Purpose
Kebab-button menu of row actions with optional icons, colors and tooltips.

## Interface
- `ActionMenu` - props `items: ActionMenuItem[], ariaLabel='Actions', disabled=false` [ActionMenu.tsx:ActionMenu]
- `ActionMenuItem` - `label, icon?, onClick, disabled?, color?, tooltip?` [ActionMenu.tsx:ActionMenuItem]
- Both re-exported by name [index.ts]

## Invariants
- All clicks `stopPropagation` so a parent table row click does not fire [ActionMenu.tsx:handleOpen, handleItemClick]
- Menu closes before the item's `onClick` runs [ActionMenu.tsx:handleItemClick]
- Items with `tooltip` are wrapped in a span so disabled items still show it, and that wrapper also stops click bubbling [ActionMenu.tsx]
- Item `label` is used as React key (must be unique) [ActionMenu.tsx]

## Side Effects
None

## Test command
npm test
