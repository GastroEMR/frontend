# documents-hooks

## Overview
Hooks for Settings > Documents: macros, note templates (list, single record, writes, duplicate) and the static template field catalog the builder places rows from. Lists use the shared server-table hook from master-hooks, and every write invalidates its list. See [../EGM.md](../EGM.md).

## Interface
- `useMacros(search)` returns the table state plus `{ handleSubmit(draft, id|null): Promise<string>, handleDelete(id): Promise<string>, isSaving }` [documents-use-macros.ts:useMacros]
- `MacroDraft`, `fromApiMacro`, `toApiMacro` [documents-use-macros.ts:fromApiMacro]
- `useNoteTemplates(search)` returns the `useMasterServerTable` shape [documents-use-note-templates.ts:useNoteTemplates]
- `useNoteTemplateMutations()` returns `{ create, update, setActive, remove, duplicate, isPending }` [documents-use-note-templates.ts:useNoteTemplateMutations]
- `copyName(name, taken): string` [documents-use-note-templates.ts:copyName]
- `fromApiNoteTemplate`, `toApiNoteTemplate`, `NoteTemplateDraft` [documents-use-note-templates.ts:fromApiNoteTemplate]
- `useNoteTemplate(id|undefined)` returns `{ template, isLoading, isError }` [documents-use-note-template.ts:useNoteTemplate]
- `useTemplateFields()` returns `{ fieldByKey: Map, groups: Map<group, TemplateField[]>, isLoading }`; `fromApiTemplateField` [documents-use-template-fields.ts:useTemplateFields]

## Invariants
- Sort keys map to API ordering: macros `title -> name`, `createdAt -> created_at`, `createdBy -> created_by__first_name`; templates add `type -> template_type` [documents-use-macros.ts:API_ORDERING] [documents-use-note-templates.ts:API_ORDERING]
- Macro writes invalidate `getSettingsDocumentsMacrosListQueryKey()` through `useInvalidatingMutation` [documents-use-macros.ts:useMacroMutation]
- Template writes invalidate every query whose key starts with the note-templates URL, so list and each cached template refresh [documents-use-note-templates.ts:useTemplateMutation] [documents-use-note-templates.ts:NOTE_TEMPLATES_URL]
- `copyName` yields `Name (copy)`, `(copy 2)`..., case-insensitive against taken names, strips stacked suffixes and truncates to 255 chars [documents-use-note-templates.ts:copyName]
- `duplicate` searches up to 200 name matches (`page_size: 200`) and drops sections whose field left the catalog [documents-use-note-templates.ts:duplicate]
- `update` seeds the retrieve cache with the saved response so reopening cannot race the refetch [documents-use-note-templates.ts:update]
- Template `isActive` defaults to `true`; section title/value/props default to empty [documents-use-note-templates.ts:fromApiNoteTemplate]
- `useNoteTemplate` is disabled when id is falsy or `'new'`; `isLoading` is false when disabled [documents-use-note-template.ts:useNoteTemplate]
- Field catalog uses `staleTime: Infinity` and keeps API order when grouping [documents-use-template-fields.ts:useTemplateFields]

## Side Effects
- Macro create/partial update/destroy; handlers resolve the API's `data.message` for the caller's toast (no snackbar here) [documents-use-macros.ts:useMacros]
- Template create, partial update (`is_active` toggle), destroy, plus list GET in `duplicate` via `settingsDocumentsNoteTemplatesList` [documents-use-note-templates.ts:useNoteTemplateMutations]
- `queryClient.setQueryData` on the template retrieve key after update [documents-use-note-templates.ts:update]

## Files
| file | role |
|---|---|
| documents-use-macros.ts | Macro list and writes |
| documents-use-note-templates.ts | Template list, writes, copy naming, mapping |
| documents-use-note-template.ts | Single template read for the builder |
| documents-use-template-fields.ts | Static field catalog and grouping |

## Verification
Run `npm test` from `frontend/`.
