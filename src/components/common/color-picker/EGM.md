# color-picker

## Purpose
Color selection: a full picker (swatches, saturation/hue/alpha, hex input) and a compact swatch button with popover.

## Interface
- `ColorPicker({ value, onChange(hex), allowAlpha? })` default [color-picker.tsx:ColorPicker]
- `ColorSwatchGrid({ value, onChange })` default; grid from `palette.swatchGrid` [color-swatch-grid.tsx:ColorSwatchGrid]
- `SwatchButton({ value, onChange, showHex?, 'aria-label'? })` default; opens a swatch popover [swatch-button.tsx:SwatchButton]

## Invariants
- Invalid `value` falls back to `#f28b82` [color-picker.tsx:FALLBACK]
- Every change emits a hex via `onChange`, with alpha only when `allowAlpha` [color-picker.tsx:commit]
- Typed hex is applied only when parseable; on blur the draft resets to the current hex [color-picker.tsx:ColorPicker]
- Selected swatch shows a tick as well as a ring (not color-only) [color-swatch-grid.tsx:ColorSwatchGrid]
- Hue slider is keyboard operable (Left/Right); the alpha slider has no key handler [color-picker.tsx:ColorPicker]
- `SwatchButton` closes after a pick; its popover sits above drawers [swatch-button.tsx:SwatchButton]
- Initial state is read from `value` once; later prop changes are not synced [color-picker.tsx:ColorPicker]

## Side Effects
- Pointer capture on drag surfaces [color-picker.tsx:dragProps]

## Test command
npm test
