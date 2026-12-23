# documents-constants

## Overview

Constants for Settings > Documents & Templates: page size, labels and route paths for the two template kinds (visit notes and macros), template type options, palette group headings, layout-group keys, and the per-row property choices the template builder offers.

## Interface

- `NOTE_TEMPLATE_ROWS_PER_PAGE` [note-template-constants.ts:NOTE_TEMPLATE_ROWS_PER_PAGE]
- `NOTE_TEMPLATE_KIND_LABELS`, `NOTE_TEMPLATE_KIND_PATHS` [note-template-constants.ts:NOTE_TEMPLATE_KIND_PATHS]
- `TEMPLATE_TYPE_LABELS`, `TEMPLATE_TYPE_OPTIONS` [note-template-constants.ts:TEMPLATE_TYPE_OPTIONS]
- `TEMPLATE_GROUP_LABELS` [note-template-constants.ts:TEMPLATE_GROUP_LABELS]
- `LAYOUT_GROUP_KEYS`, `isLayoutGroup(key)` [note-template-constants.ts:isLayoutGroup]
- `SECTION_PROP_OPTIONS` - choices and unset fallback per `TemplateSectionProps` key [note-template-constants.ts:SECTION_PROP_OPTIONS]

## Invariants

- Page size is 10 [note-template-constants.ts:NOTE_TEMPLATE_ROWS_PER_PAGE]
- Kind paths: `visit-note` is `/settings/documents/note-templates`, `macro` is `/settings/documents/macros` [note-template-constants.ts:NOTE_TEMPLATE_KIND_PATHS]
- Template types: visit, endoscopy, manometry, order, injection, infusion [note-template-constants.ts:TEMPLATE_TYPE_LABELS]
- Palette groups in order: header, layout, clinical, history, infusion ("Infusion / Injection") [note-template-constants.ts:TEMPLATE_GROUP_LABELS]
- Layout wrapper keys are `layout-group-in-2-columns` and `layout-group-in-1-column` [note-template-constants.ts:LAYOUT_GROUP_KEYS]
- Row property fallbacks: title_position `right`, text_style `bold`, text_size `9`, text_align `left`, list_type `bullets`, choice_style `dropdown`; sizes offered are 9, 10, 11, 12, 14, 16, 18 pt [note-template-constants.ts:SECTION_PROP_OPTIONS]

## Side Effects

None [note-template-constants.ts:isLayoutGroup]

## Files

| File | Role |
|---|---|
| note-template-constants.ts | Template kinds, types, group labels, layout keys, row property options |

## Verification

Run `npm test` from `frontend/`.
