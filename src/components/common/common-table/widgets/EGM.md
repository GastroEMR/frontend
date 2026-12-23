# common-table/widgets

## Purpose
MUI sx style objects for table header and body cells.

## Interface
- `heading` - sx for `.MuiTableCell-head`/`-body` via tableCellClasses [common-table-widgets.ts:heading]
- `tableCellCss` - container-level sx targeting `.MuiTableCell-head`/`-body` with `!important` padding [common-table-widgets.ts:tableCellCss]

## Invariants
- Colors come from `theme/palette` only (neutral 00/70, outline.decorative) [common-table-widgets.ts:heading]

## Side Effects
None

## Test command
npm test
