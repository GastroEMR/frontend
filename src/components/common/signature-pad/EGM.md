# signature-pad

## Purpose
Draw-your-signature canvas (mouse, finger, stylus) that returns a cropped white-background PNG.

## Interface
- `SignaturePad({ onDone(png: Blob), onCancel?, height?, isSaving?, error? })`, type `SignaturePadProps` [index.ts, signature-pad.tsx:SignaturePad]
- `inkBounds(pixels, width, height, pad)` returns padded box or null if blank [ink-bounds.ts:inkBounds]

## Invariants
- Canvas is white-filled, never transparent; sized in device pixels [signature-pad.tsx:paintWhite, attach].
- Backing store is initialized once (stable `attach` callback) so re-renders do not erase the drawing; if mounted with zero width it waits for first layout via ResizeObserver [signature-pad.tsx:attach].
- "Use signature" and "Clear" are disabled without ink; pad ignores input while `isSaving`; Cancel renders only if `onCancel` given [signature-pad.tsx:SignaturePad].
- Output is cropped to the ink box plus 8 CSS px padding [signature-pad.tsx:use, ink-bounds.ts:inkBounds].
- A tap draws a dot [signature-pad.tsx:start].

## Side Effects
- Pointer capture, canvas drawing, ResizeObserver, `canvas.toBlob` then `onDone` [signature-pad.tsx].

## Test command
npm test
