# macro-text-area

## Purpose
Note textarea where typing `@` opens a searchable, paged list of Settings macros and inserts the chosen one.

## Interface
- `MacroTextArea` (default) - `CustomTextAreaProps` minus `onChange/onKeyDown/placeholder`, plus `placeholder?`, `onChange(value: string)` [macro-text-area.tsx:MacroTextArea]
- `MACRO_PLACEHOLDER` = 'Type @ to insert a macro' [macro-text-area.tsx]
- `macroQuery(text, caret)` -> `{start, query}|null`; `insertMacro(text,start,caret,body)` -> `{text,caret}`; `matchParts(name,search)` [macro-query.ts]
- Style objects `paperSx, headerSx, listSx, rowSx, rowIconSx, emptySx, footerSx, kbdSx` [macro-text-area-styles.ts]

## Invariants
- `@` triggers only at text start or after whitespace; query max 40 chars, single line [macro-query.ts:macroQuery]
- Inserted text is `description || name` [macro-text-area.tsx:keyDown, pick]
- Keys while open: Esc closes (stopPropagation), Up/Down cycle, Enter/Tab insert [macro-text-area.tsx:keyDown]
- Search debounced 200ms; page size 10; next page at list end or within 48px of scroll end [macro-text-area.tsx:PAGE_SIZE, PREFETCH_EDGE]
- List closed when disabled or on blur; mouse-down in list does not blur [macro-text-area.tsx]

## Side Effects
- Network: `settingsDocumentsMacrosList` via `usePagedList`, enabled only while open [macro-text-area.tsx:usePagedList]
- `requestAnimationFrame` sets caret after insert; `scrollIntoView` on highlight [macro-text-area.tsx:pick, move]

## Test command
npm test
