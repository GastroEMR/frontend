# material-symbol

## Purpose
Renders one Material Symbols Outlined glyph via font ligature, restricted to a typed name subset.

## Interface
- `MaterialSymbol({ name, size=20, color?, sx? })` default [material-symbol.tsx:MaterialSymbol]
- Types `MaterialSymbolName` (union of allowed glyph names), `MaterialSymbolProps` [material-symbol.tsx]

## Invariants
- Name must be in the `MaterialSymbolName` union, which mirrors the font subset; add a name here and in the font URL together [material-symbol.tsx:MaterialSymbolName]
- Always `aria-hidden`; the parent control supplies the accessible name [material-symbol.tsx:MaterialSymbol]
- Color inherits unless `color` given; `sx` array or single value is merged [material-symbol.tsx:MaterialSymbol]

## Side Effects
- None in code; glyphs render only once the Google font loads (index.html) [material-symbol.tsx]

## Test command
npm test
