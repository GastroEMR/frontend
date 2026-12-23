---
name: complications-ui
description: Complications page, drawer, table, filters, stat tiles and print sheet rules plus verification. Use when changing anything under features/complications/components/ or pages/complications-page.tsx.
---

# Complications UI

Read `ui-styling` and `forms` first; this is only what is specific to the Complications screen.

## Source of truth

Design: https://fadel-gastro-ehr.vercel.app/screens/complications.html (JS
`/js/screens/complications.js`, data `/data/complications.js`). Two deliberate deviations:
**Date of Occurrence is required** and defaults to today (an undated row drops out of every date
filter), and **there is no Complication Rate tile** — the rate needs a procedure link the table
does not have, so a denominator here would be invented.

## Page (`pages/complications-page.tsx`)

`listPageSx` → toolbar (`listToolbarSx`, `data-no-print`): h1 "Complications Tracker";
`listToolbarActionsSx` with `CustomSearchFilter` ("Search patient or procedure" — the API matches the
procedure name, and the patient on rows mirrored from an encounter; the notes are deliberately not
searched), a `Badge`-wrapped **Filters** outline button opening a `Popover`
(`listFilterPopoverPaperSx`) — its icon is MUI's `FilterAltOutlinedIcon` **SVG**, not
`<MaterialSymbol name="filter_alt">`, because `filter_alt` is missing from the webfont subset
Google serves for the `icon_names` list in `index.html` and the button rendered its ligature
text instead of a funnel; before adding any `MaterialSymbol`, check the glyph actually arrives, **Print Report**
outline button (`print` icon, `disabled` while empty, loading while the PDF is built — see
`complications-integration`; **no Download Report** — Figma has only Filters and Print Report here, KAN-1958), primary **Record Complication**
(`add` icon). Then the tiles in their own band (`statsBandSx`, `mt: 2.5` — the toolbar and the
tiles must not touch), the `listTableRegionSx` table, the drawer, the `ConfirmationPopUp`,
`{snackbar}` and `<ComplicationsPrintSheet />` last. **Every screen region is `data-no-print`.**

- Empty messages: error → "Complications could not be loaded."; filtered/searched → "No
  complications match these filters."; else "No complications recorded yet."
- Toasts: "Complication recorded successfully." / "Complication updated successfully." /
  "Complication deleted successfully."
- Delete dialog: `destructive`, title "Delete Complication?", `confirmLabel="Delete"`, message
  `"<Type> recorded for <procedure> on <date> will be removed from the tracker."`, a server
  rejection stays in the dialog via `errorMessage` (inventory pattern).

## Stat tiles (`components/complications-stats.tsx`)

`StatTiles` ×5 with `columns={5}` so they fill one row; `Skeleton variant="rounded" height={84}` ×5
in `statGridSx(5)` while loading:

| Label | Value | icon / tone |
|---|---|---|
| Total Complications | `summary.total` | `monitor_heart` / `critical` |
| Mild / Moderate / Severe | `summary.by_severity.<level>` (KAN-1959) | `monitor_heart` / `info`, `warning`, `critical` |
| Most Common Type | `COMPLICATION_TYPE_META[type]?.label ?? '—'` | `group` / `brand` |

The figures are sized with `valueFontSize={18}` so they read at the page heading's size rather
than the dashboard's larger default — that prop exists on `StatTiles` for exactly this.

**No Complication Rate tile** (it was a permanent dash and gave its place to the severity cards):
the rate is complications ÷ cases and its denominator is still an open product decision. **Do not
compute one** — a guessed denominator printed "150.0% of 2 cases" once, which reads as a real
figure. Bring the tile back only when `summary/` can divide honestly.

## Table (`components/complication-table.tsx`)

`DataTable` + `SortableHeader` + `Paginator`, `tableLayout="fixed"` so **every column needs a
`width`** (a widthless column collapses to nothing). Columns: Date (sortable `occurred_on`,
`formatOccurredOn` → the app's `formatDate`, KAN-2106), **Patient**,
Procedure, **Provider** (KAN-1959 renamed it from Physician), Complication (`SettingsToneChip … outlined` from
`COMPLICATION_TYPE_META`), Severity (outlined chip from `SEVERITY_META`, `—` when blank), Notes
(`clipText(notes, 60)` with the full note as the themed MUI `Tooltip`, **never the `title` attribute** — `title` draws the browser's black
bubble, while `Tooltip` picks up the light styling in `src/theme/index.ts` that the code masters'
tables use; the Complication chip gets the same tooltip carrying the Other detail), **Action** —
the app-wide `ActionMenu`
kebab, `label: 'Action'`, `width: ACTIONS_COLUMN_WIDTH`, `align: 'right'`, items View, Edit and
Delete (`palette.negative.main`).

**Patient and Provider** read `patient_name` / `physician_name` on a row mirrored from an
encounter, and a dash (`NOT_LINKED`) on a typed row — it links to no case, so there is nobody to
name. Do not invent a source for them. A mirrored row (`linked`) has Edit / Delete like any other
— the API applies them to the encounter's log (KAN-1959); its view drawer adds Patient, Provider and **Open encounter**
(`/encounters/<appointment_uuid>`). The **print sheet carries them too** (KAN-1959 QA), dashed the same way.

## Drawer (`components/complication-form-drawer.tsx`)

The design's five fields. **Record fetches nothing** — every field is free text, a fixed enum or a
date. **Edit reads the row back by uuid** (`useComplicationsRetrieve`, enabled only when open with
a uuid) and builds the fields from that response, showing a `FormSkeleton` while it lands; a
failed fetch falls back to the table's copy.

The file is **two components on purpose**: the drawer shell fetches, and an inner
`ComplicationForm` holds `useForm` and is **keyed by the row** (`key={row?.uuid ?? 'new'}`).
`CustomDrawer` sets `keepMounted`, so a form in the shell never unmounts and `useForm` reads
`defaultValues` **once** — on the page's first render, when nothing is selected. That is exactly
how every edit opened blank with today's date. Keep the split; do not move `useForm` up, and do
not "fix" a stale form with a `reset()` effect, which fights the user's typing on every refetch.

`FIELD_PATHS` snake → camel + `applyServerFieldErrors`, fallback `getApiErrorMessage`;
`DrawerFormFooter saveLabel={row ? 'Save Changes' : 'Record Complication'} sticky`.

| Field | Control | Rule (`complication-form-schema.ts`) |
|---|---|---|
| Procedure * | `RHFInput` "e.g. Colonoscopy", `maxLength 120` | `required('Procedure').max(120, msg.maxLength(...))` |
| Complication Type * | `RHFSelect` from `COMPLICATION_TYPE_META` | `requiredSelect('Complication Type')` |
| Other Complication Type * | `RHFInput`, shown **only** while the type is `other` (`useWatch`) | optional in the object, required by the schema's `superRefine` — a flat `required` would block every other type |
| Severity | `RHFSelect` from `SEVERITY_META`, `enableDeselect` | `z.string()` |
| Date of Occurrence * | `RHFDatePicker disableFuture`, `minDate` = `encounterDate` when tied to an encounter | `requiredDate(...).refine(isNotFuture, msg.notFuture(...))`; `superRefine` refuses a day before `encounterDate` (KAN-1959); the picker gets the same `BEFORE_ENCOUNTER_MESSAGE` via `minDateMessage`, since it refuses a typed earlier day first |

`encounterDate` is a hidden form value — the picked encounter's day, or an edited mirrored row's
`encounter_date`. While it is set the form is "tied": procedure locked, types narrowed to
`ENCOUNTER_TYPES`, no date before it. Never sent.
| Notes | `RHFTextArea minRow={5} disableResize` — a fixed box, so the drag handle cannot stretch it over the sticky footer | `text('Notes', 2000)` |

`emptyComplicationForm()` is a function so today is the day the drawer opens. Both enum item lists
are built once at module load. Messages only via `msg.*` / the ready-made rules.

## View drawer (`components/complication-view-drawer.tsx`)

The kebab's **View** opens a read-only `CustomDrawer` ("Complication Details") that reads the row
back by uuid and lists Procedure, Complication Type (chip), the Other detail when there is one,
Severity, Date, Notes, then a ruled-off block with recorded-by and last-updated-by plus their
timestamps. Skeleton lines while the fetch lands. It is a separate component, not the form in a
disabled state — a disabled form reads as "you may not edit this", which is not what View means.

## Filters panel (`components/complications-filters-panel.tsx`)

`useDraftFilters` + three `FilterGroup`s: **Date range** (two `DatePickerField`s From / To,
**stacked**, `showClearIcon`, each bounding the other — side by side they squeezed below their own
width in the popover, KAN-1959), **Complication type** (`CustomMultiSelect` from
`COMPLICATION_TYPE_META`) and **Provider** — the table's word, KAN-1959 (`CustomMultiSelect` from `useProviderOptions()`,
`enableSearch` — matches only rows mirrored from an encounter). Footer Clear / Apply.
`activeComplicationFilterCount` counts each set date, type and physician as one.

## Print sheet (`components/complications-print-sheet.tsx`)

Props `{ rows, total, summary, scopeLabel }`. `printSheetSx` root, `aria-hidden`:

1. `<PracticePrintHeader config={config} logoSrc={logoUrl} />` — the practice's **default print
   configuration** (`useDefaultPrintConfiguration()` from `features/settings`), the same header
   the patient interview prints, so what appears is what Settings → Practice → Print built. The
   logo is fetched through the API client, so it goes through `versionedPath` + `useObjectUrl`,
   never a bare `src`.
2. h1 "Complications Report" and the scope line (dates or "All dates" · types · `Matching "…"` ·
   N recorded · Printed …).
3. A fixed five-column figure row, the tiles' order: Total, Mild, Moderate, Severe, Most Common Type
   (each cell wraps — a long type name once overflowed beside the Mild figure).
4. The 7-column `printTableSx` table — Date, Patient, Procedure, Provider, Complication Type, Severity, Notes —
   empty → "No complications were recorded in this period."
5. The "Showing the first 200 of N" footer when `total > rows.length`.
6. Two ruled signature lines ("Authorized Signature", "Date") in a `breakInside: 'avoid'` block.

Never print the live DOM — the global `[data-no-print]` rule hides the screen.

## Verify before calling it done

The user tests this one manually — **do not drive a headed browser for it**. Confirm with
`npx tsc -b`, `npm run lint`, `npm run test`, `npm run build`, and curl against a running backend:
record a complication, read `/api/complications/summary/` (no `rate` key), search a word that is
only in the notes, and check a patient token gets 403.
