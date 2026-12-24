# hooks

## Overview
React hooks wrapping the generated SDK (TanStack Query) for the encounter feature: opening a procedure encounter, its documents, logs and procedure report, the clinic visit note and its templates, visit coding, lookup option lists, rail medication writes, PDF actions and a back-navigation helper. Writes put the server copy into the query cache and invalidate the encounter header.

## Interface
- [use-encounter.ts:useEncounter] opens (POST) the appointment's encounter then reads it; returns encounter, isLoading, error, refresh, selectStep, close, isClosing.
- [use-encounter-document.ts:useEncounterDocument] one document: spec, values, save, sign, unsign.
- [use-encounter-log.ts:useEncounterLog] one log: rows, add, edit, remove, end plus pending flags.
- [use-procedure-report.ts:useProcedureReport] report tab and writes (save, sign, unsign, findings, photos); [use-procedure-report.ts:defaultReportKind]; type [use-procedure-report.ts:ReportKind].
- [use-visit-note.ts:useVisitNote] clinic note: templates, template, values, isNew, intake, signed, save, signAndLock, withdrawSignature.
- [use-visit-note.ts:useNoteTemplates] active note templates (plus the saved note's own if inactive).
- [use-visit-note.ts:noteValues] saved answers to field values.
- [use-visit-note-document.ts:useVisitNoteDocument] appointment, note, facts.
- [use-visit-coding.ts:useVisitCoding] visit billing codes: coding, hidden, isLoading, save.
- [use-lookup-options.ts:useLookupOptions] options/loading/denied for a lookup kind; [use-lookup-options.ts:vitalLabel]; types [use-lookup-options.ts:LookupOption], [use-lookup-options.ts:LookupOptionsKind].
- [use-rail-medications.ts:toTriageMedications], [use-rail-medications.ts:saveTriageMedications], [use-rail-medications.ts:useRefreshMedications].
- [use-pdf-actions.ts:usePdfActions] Print/View/Download runner; [use-pdf-actions.ts:useSheetJob]; [use-pdf-actions.ts:pdfFileName]; type [use-pdf-actions.ts:PdfAction].
- [use-go-back.ts:useGoBack] returns a Back handler.
- [use-scribe.ts:useScribe], [use-scribe.ts:draftOf], [use-scribe.ts:linesToCopy], [use-scribe.ts:SCRIBE_VISITS], [use-scribe.ts:scribeVisitFor] the AI scribe's design, on the dummy data only: every clinic visit plays the one sample conversation, and a visit that already has a note opens on the finished draft.

## Invariants
- Opening is idempotent and the encounter is opened once per appointment [use-encounter.ts:useEncounter].
- Loading persists until this appointment's open answered, never showing the prior result [use-encounter.ts:useEncounter].
- Log lists are not paged and a first write also refreshes the encounter header [use-encounter-log.ts:useEncounterLog].
- Complication log writes also invalidate the Complications Tracker [use-encounter-log.ts:useEncounterLog].
- The provider name is not sent when signing; the server uses the signed-in account [use-encounter-document.ts:useEncounterDocument].
- Report saves run one after another [use-procedure-report.ts:useProcedureReport].
- An "other" procedure opens on the colonoscopy tab [use-procedure-report.ts:defaultReportKind].
- Finding writes also invalidate the specimens log [use-procedure-report.ts:useProcedureReport].
- Saved answers are stored by question label, not field key [use-visit-note.ts:useVisitNote].
- Signing files the answers first, then signs [use-visit-note.ts:useVisitNote].
- A signed note is exposed as `signed`, otherwise null [use-visit-note.ts:useVisitNote].
- Lookup lists use page size 200 and 5-minute stale time; only the selected kind's query is enabled [use-lookup-options.ts:useLookupOptions].
- A 403 is reported as `denied` [use-lookup-options.ts:useLookupOptions].
- Coding is hidden when there is no appointment or the API code is `no_appointment` [use-visit-coding.ts:useVisitCoding].
- Back goes to `location.state.from`, else history -1, else the fallback when the entry key is 'default' [use-go-back.ts:useGoBack].
- A missing PDF raises pdfFailed [use-pdf-actions.ts:usePdfActions].

## Side Effects
- Network via SDK hooks: [use-encounter.ts:useEncounter] (create, retrieve, step update, close), [use-encounter-document.ts:useEncounterDocument], [use-encounter-log.ts:useEncounterLog], [use-procedure-report.ts:useProcedureReport], [use-visit-note.ts:useVisitNote] (triage form, sign POST, sign DELETE with body, note templates), [use-visit-coding.ts:useVisitCoding], [use-lookup-options.ts:useLookupOptions], [use-visit-note-document.ts:useVisitNoteDocument], [use-rail-medications.ts:saveTriageMedications] (PATCH triage).
- Cache writes and invalidations in the above and [use-rail-medications.ts:useRefreshMedications]; scheduling cache via invalidateScheduling [use-encounter.ts:useEncounter].
- Navigation: [use-go-back.ts:useGoBack].
- PDF: print, view in new window, or download a blob file [use-pdf-actions.ts:usePdfActions].
- No storage.

## Verification
- Run: `npm test` (from frontend/)
