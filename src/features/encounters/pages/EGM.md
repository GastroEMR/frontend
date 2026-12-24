# pages

## Overview
Route-level screens: the procedure-day encounter (patient card, step rail, step body, clinical rail), the clinic visit note editor, and the read-only encounter summary with print preview. Files: encounter-page.tsx, clinic-visit-page.tsx, encounter-summary-page.tsx, encounter-summary-page-styles.ts.

## Interface
- [encounter-page.tsx:default EncounterPage] procedure encounter page; renders a STEP_BODIES entry per step and a reschedule dialog.
- [clinic-visit-page.tsx:default ClinicVisitPage] clinic visit page, mounting an internal VisitNoteEditor with draft save, sign and withdraw handlers.
- [encounter-summary-page.tsx:default EncounterSummaryPage] filed note summary with Print/Download preview dialog.
- [encounter-summary-page-styles.ts:pageSx], [encounter-summary-page-styles.ts:headerSx], [encounter-summary-page-styles.ts:titleSx], [encounter-summary-page-styles.ts:subtitleSx], [encounter-summary-page-styles.ts:signedChipSx], [encounter-summary-page-styles.ts:draftChipSx], [encounter-summary-page-styles.ts:panesSx], [encounter-summary-page-styles.ts:railSx], [encounter-summary-page-styles.ts:railCardSx], [encounter-summary-page-styles.ts:railTitleSx], [encounter-summary-page-styles.ts:documentScrollSx], [encounter-summary-page-styles.ts:footerSx] style objects.

## Invariants
- The substep rides in the `?sub=` URL param; the step is kept server-side [encounter-page.tsx:EncounterPage].
- While the consent is unsigned and the checklist unfiled on an open encounter, the checklist step shows Procedure > Patient consent [encounter-page.tsx:EncounterPage].
- Reschedule is offered only when not closed, checklist not filed and `canReschedule` holds [encounter-page.tsx:EncounterPage].
- A closed encounter keeps its step; selectStep does not persist for it [encounter-page.tsx:EncounterPage].
- Pre-op signing is blocked until the checklist is filed [encounter-page.tsx:ProcedureStep].
- The editor mounts only once the saved note has arrived and keeps its own state on refetch [clinic-visit-page.tsx:ClinicVisitPage].
- Seeds fill only a new note; a saved draft takes intake only [clinic-visit-page.tsx:VisitNoteEditor].
- The AI scribe (dummy data only) writes to the note through `addToNoteRef`, one section per click, and only while the note is unsigned [clinic-visit-page.tsx:ClinicVisitPage].
- Saving is blocked while any date box is invalid [clinic-visit-page.tsx:VisitNoteEditor].
- Leaving with unsaved changes asks first, except during a save/sign [clinic-visit-page.tsx:VisitNoteEditor].
- Signer is the encounter provider or a `encounters.sign_encounter` holder [clinic-visit-page.tsx:ClinicVisitPage].
- Missing coding sends Save & Sign to the Coding card instead of the dialog; `coding_incomplete` is re-raised to the dialog [clinic-visit-page.tsx:ClinicVisitPage].
- Infusion open notes keep the vitals table in step with the visit's sets [clinic-visit-page.tsx:VisitNoteEditor].
- The Encounter Summary shows every vital set linked to the visit (any care type, draft or signed) as its own Vitals section, separate from any vitals field in the template; template fields show only what was filed [encounter-summary-page.tsx:EncounterSummaryPage], [note-values.ts:visitVitalsGrid].
- The summary is read-only; signature shows only when signed [encounter-summary-page.tsx:EncounterSummaryPage].
- Print requires permission `encounters.print_note` [encounter-summary-page.tsx:EncounterSummaryPage].

## Side Effects
- Network through hooks and SDK: [encounter-page.tsx:EncounterPage] (useEncounter, appointment retrieve), [clinic-visit-page.tsx:ClinicVisitPage] (appointment, patient, triage, note, coding), [encounter-summary-page.tsx:EncounterSummaryPage] (appointment, patient, vitals list, note, print configuration logo).
- Navigation: reschedule success to `/schedule` with a notice [encounter-page.tsx:EncounterPage]; draft save to `from` or `/schedule/encounters` with a notice, sign to `/encounters/visit/<uuid>/summary` [clinic-visit-page.tsx:ClinicVisitPage]; Back/Close via useGoBack [encounter-summary-page.tsx:EncounterSummaryPage].
- URL params replace via setSearchParams [encounter-page.tsx:EncounterPage].
- Browser: `beforeunload` listener [clinic-visit-page.tsx:VisitNoteEditor]; matchMedia read [clinic-visit-page.tsx:ClinicVisitPage].
- PDF generate, print and file download [encounter-summary-page.tsx:EncounterSummaryPage].
- Toasts via useSnackbar in all pages.

## Verification
- Run: `npm test` (from frontend/)
