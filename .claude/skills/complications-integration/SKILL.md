---
name: complications-integration
description: Wiring the Complications screen to the API. Use when touching features/complications/hooks/**, its mutations or filters, or after regenerating the SDK for complications.
---

# Complications integration

Read `api-integration` first; this is only what is specific to `features/complications/`.

## SDK surface (`src/sdk/complications.ts`)

Hooks: `useComplicationsList`, `getComplicationsListQueryKey`, `useComplicationsCreate`,
`useComplicationsPartialUpdate`, `useComplicationsDestroy`, `useComplicationsSummaryRetrieve`,
`getComplicationsSummaryRetrieveQueryKey`. Schemas: `Complication`, `ComplicationWrite`,
`PatchedComplicationWrite`, `ComplicationSummary`, `ComplicationTypeEnum`, `SeverityEnum`,
`ComplicationsListParams`, `ComplicationsSummaryRetrieveParams`. Missing → `npm run sdk:gen`
against a running backend (`OPENAPI_URL=http://127.0.0.1:<port>/api/schema/?format=json` when
`:8000` belongs to another project).

A row typed in the tracker is standalone (`procedure_name` free text). A row mirrored from an
encounter complication has `linked: true`, `appointment_uuid`, `patient_name`, `physician_name`
`encounter_date` (all `null` on a typed row). Its PATCH / DELETE go through the encounter's own log
server-side (KAN-1959) — the encounter's types only, no date before `encounter_date`, and 409
`ENCOUNTER_CLOSED` once the encounter is closed. Encounter complication writes invalidate this cache
(`encounters/hooks/use-encounter-log.ts`). Its `severity` is typed `SeverityEnum` but the API sends `''` when nobody
graded it — always guard (`row.severity && SEVERITY_META[row.severity]`).

## List hook (`hooks/complications-use-list.ts`)

- `useComplications({ search, filters })` wraps `useMasterServerTable` with
  `orderingFor: { occurred_on, created_at }`, `fromApi: identity`, `extraParams:
  complicationListParams(filters)`. **Never send a default `ordering`** — the API is newest first.
- `complicationListParams(f)` sends only what is set: `date_from`, `date_to`, csv
  `complication_type`, csv `physician` (provider uuids — matches only rows mirrored from an
  encounter; a typed row has no provider).
- `table.listParams` (added to `useMasterServerTable` for this) is the exact request the table
  made. The print query reuses it with `page: 1, page_size: PRINT_ROW_CAP` (200 — the API's
  `max_page_size`). `// ponytail: 200-row print cap, add a CSV export like MedicationExportView if a filtered log outgrows it`.
- Mutations `createComplication / updateComplication / deleteComplication` each `await mutateAsync`
  then `invalidateComplications(queryClient)`; `isDeleting` gates the confirm dialog.
- `toApiComplication(values)` maps camelCase → snake_case: trimmed `procedure_name` and `notes`,
  `severity: values.severity || ''`, and `other_type` **only** when the type is `other` (a detail
  typed and then abandoned must not ride along under a named type). `created_by` / `updated_by`
  are stamped server-side.

## Summary hook (`hooks/complications-use-summary.ts`)

`useComplicationSummary(table.listParams)` strips `page` / `page_size` / `ordering` and sends the
rest, with `staleTime: 30_000` and `placeholderData: keepPreviousData`. Same debounce as the table
because it is the table's own params. It answers `{total, most_common_type, by_severity}` —
**there is no rate**, and the tiles must not compute one (see `complications-ui`).

## Cache (`hooks/complications-cache.ts`)

`invalidateComplications(queryClient)` → the list key **and** the summary key. Every write moves
the tiles, so both go together.

## Record reads only open encounters; View and Edit read by id

**Record** fires one lookup: `useEncountersProcedureList({ status: 'open', page_size: 200 })` for the
optional **Procedure Encounter** picker (label `patient - procedure - date - provider`; a 403 shows
`LookupDeniedHint`). Picked → the procedure is filled from the encounter and locked, the type list
narrows to `ENCOUNTER_TYPES` (the encounter log has no sedation / cardiopulmonary), and
`createComplication` posts `toEncounterComplication(values, initials)` to the encounter's
`complications` log (labels, not enum values; initials from the session user) — the server mirrors
it back into the tracker. Not picked → the typed row as before. Edit never shows the picker. No
`usePatientSearch`, no `useProviderOptions`.

**View and Edit** both call `useComplicationsRetrieve(uuid, { query: { enabled: open && Boolean(uuid) } })`
and render from that response, so neither shows a stale table copy. Each falls back to the row the
kebab was opened on if the fetch fails.

## Printing is a PDF, not `window.print()`

`ComplicationsPrintSheet` is rasterized by `elementToPdf` and handed to the browser by
`printPdfBlob` (`src/lib/print-to-pdf.ts`) — the same path the patient interview prints by, so the
practice's paper size, orientation, margins and footer are honoured. The page mounts the sheet in
a portal **off-screen** (`position: fixed; left: -10000px`), never `display: none`, because the
capture measures real layout. Nothing on the page carries `data-no-print` any more.

## Tests

`hooks/complications-use-list.test.ts` (params, filter count, body mapping) and
`components/complication-form-schema.test.ts`. `*.test.ts` only — a `.test.tsx` never runs.

## Don'ts

- No client-side counting or rate math — the list is paginated; the API computes the figures.
- No patient or physician lookup on this screen — names come only on mirrored rows (the encounter picker's labels aside).
- No default `ordering`, no second invalidation helper, no mock data.
