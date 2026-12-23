# skippable-field

## Purpose
A required contact field (email/mobile) that may be skipped with a typed reason ("Skip & add note"), stored in its own form value.

## Interface
- Default export `SkippableField<T>({ control, label, name, noteName, required, placeholder, phone?, isEmail?, hint?, labelExtra?, sx? })` [skippable-field.tsx:SkippableField]
- `checkNote(raw)` returns `{note}` or `{error}` [skip-note.ts:checkNote]; `NOTE_MAX = 500` [skip-note.ts:NOTE_MAX]
- Style tokens `skipLabelRowSx`, `skipLinkSx`, `noteActionSx` [skippable-field-styles.ts]

## Invariants
- Note is trimmed, must be non-empty and at most 500 chars [skip-note.ts:checkNote].
- "Skip & add note" shows only when `required` and no note exists [skippable-field.tsx:SkippableField].
- The note is never written into `name`; saving a note sets `noteName` first, then clears `name` to '' so revalidation clears "required" [skippable-field.tsx:save].
- With a note, the input is disabled and shows the note; removing the note restores the input [skippable-field.tsx:SkippableField].

## Side Effects
- Writes form state through react-hook-form `useController` on `name` and `noteName` [skippable-field.tsx:SkippableField].

## Test command
npm test
