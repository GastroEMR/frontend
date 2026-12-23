# custom-text-area/widgets

## Purpose
Style objects for `CustomTextArea`.

## Interface
- `editTextAreaStyle.textArea` base textarea styles; `.errorMessage` red border class style [custom-textarea-widgets.tsx:editTextAreaStyle]

## Invariants
- Focus shows primary border and 3px ring; no outline [custom-textarea-widgets.tsx:editTextAreaStyle]
- Colors from `theme/palette` only [custom-textarea-widgets.tsx]

## Side Effects
- None

## Test command
npm test
