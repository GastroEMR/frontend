# section-placeholder

## Purpose
Centered "coming soon" body for a feature page not yet built.

## Interface
- `default SectionPlaceholder({title, description?})`, `SectionPlaceholderProps` [section-placeholder.tsx:SectionPlaceholder].

## Invariants
- `description` defaults to "This section is coming soon." [section-placeholder.tsx:SectionPlaceholder].
- Scaffolding only: when the real page is built, replace the placeholder in that page rather than extending this component [section-placeholder.tsx doc comment].
- `title` should match the navbar label [section-placeholder.tsx:SectionPlaceholderProps].

## Side Effects
None.

## Test command
npm test
