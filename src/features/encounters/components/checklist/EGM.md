# checklist
## Overview
Step 1 (pre-procedure checklist) UI for an encounter. `PreCheckSheet` wraps the generic `SpecForm` renderer and supplies custom widgets (time in room, allergy review, NPO choice, IV access chips, staff initials). `ChecklistDefaults` provides Set Default, Use Default and Preview Default buttons for a practice-wide checklist template. Both read the form from a surrounding react-hook-form `FormProvider` (via `useFormContext`).
## Interface
- Default export `PreCheckSheet` (props spec, disabled, signedName, signedAt, missing, dob, patientUuid): SpecForm plus widgets `time-in-room`, `allergy-checks`, `npo-choice`, `iv-access`, `staff-initials` [pre-check-sheet.tsx:PreCheckSheet]
- Default export `ChecklistDefaults` (props spec, disabled, onSuccess, onError): default-template buttons, preview dialog, overwrite-confirm dialog [checklist-defaults.tsx:ChecklistDefaults]
## Invariants
- Chart allergies are fetched Active, page_size 10, and only the first 10 are filed [pre-check-sheet.tsx:PreCheckSheet]
- Filing of `chartAllergies` into the form is skipped when `disabled` or the query has not succeeded, and when the saved lines already equal the chart's [pre-check-sheet.tsx:PreCheckSheet]
- The instruments master is queried only if some spec field has `source === 'instruments'` [pre-check-sheet.tsx:PreCheckSheet]
- A time-in-room audit entry is appended only when a prior value exists and the new value differs [pre-check-sheet.tsx:stamp]
- Staff initials are read-only, shown from `signedName` or the session, never typed [pre-check-sheet.tsx:staffInitials]
- NPO status is a multi-select array; `npoExtended` shows only while `isRequired` holds [pre-check-sheet.tsx:npoChoice]
- IV chip toggles read from `form.getValues()` at click time; typing in `ivDetails` drops only chips no longer named in the text [pre-check-sheet.tsx:ivAccess]
- Patient-owned spec fields (`patient_owned`) and blank values are excluded from the saved default [checklist-defaults.tsx:ChecklistDefaults]
- "Use Default" is disabled when `disabled` or there are no comparison rows; it opens the overwrite dialog only if some row `differs`, else fills blanks only [checklist-defaults.tsx:useDefault]
- "Set Default" is wrapped in `PermissionGate` with `SET_DEFAULT_PERMISSION` [checklist-defaults.tsx:ChecklistDefaults]
## Side Effects
- GET active patient allergies `usePatientsAllergiesList` [pre-check-sheet.tsx:PreCheckSheet]
- GET instruments master `useSettingsMasterInstrumentsList` (conditional) [pre-check-sheet.tsx:PreCheckSheet]
- Mutates form values (`form.setValue`) for chartAllergies, timeInRoom, timeInRoomAudit, allergyChecks, ivGauge/ivSite/ivTrials, ivDetails [pre-check-sheet.tsx:PreCheckSheet]
- Reads session (`getSession`) for audit `by` and initials name [pre-check-sheet.tsx:stamp]
- GET `useEncountersProcedureDefaultsRetrieve('checklist')`; PUT via `useEncountersProcedureDefaultsUpdate`, then invalidates the retrieve query key [checklist-defaults.tsx:setDefault]
- Calls onSuccess/onError callbacks with MSG strings [checklist-defaults.tsx:setDefault, applyDefault]
## Verification
- Run: `npm test` (from frontend/)
