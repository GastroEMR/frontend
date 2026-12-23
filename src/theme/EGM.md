# theme

MUI theme and design tokens; the only source of colors.

## Interface

- [palette.ts:palette] token object; type [palette.ts:Palette].
- [index.ts:default] MUI theme from `createTheme`; re-exports `palette`; [index.ts:PLACEHOLDER_FONT_SIZE] = '14px'.
- [scrollbar.ts:thinScrollbarSx], [scrollbar.ts:hiddenScrollbarSx] sx fragments.

## Invariants

- Breakpoints xs0/sm600/md900/lg1200/xl1536 [index.ts:breakpoints].
- zIndex modal 1500, snackbar 1600, tooltip 1700 so they stay above `CustomDrawer` (1400) [index.ts:zIndex].
- `MuiPopover` defaults `disableEnforceFocus: true` [index.ts:components.MuiPopover].
- Tooltips are white with border and shadow globally [index.ts:components.MuiTooltip].
- Theme colors map from `palette` tokens, except `common.black` which is literal '#000000' [index.ts].

## Side Effects

None (pure values; no I/O at import).

## Tests

`npm test` (theme.test.ts).
