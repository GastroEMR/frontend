# data

## Overview
Pure data helpers for the encounter feature: document-spec value logic (visibility, required, outstanding, status), the zod doc schema, checklist default comparison, session-stored card defaults, clinical-rail section builders and the Copy plan, visit-note value/date helpers, past-visit history entries, visit facts and seeds, print formatting, and the patient card mapper. Files: session-defaults.ts, spec-values.ts, card-patient.ts, note-values.ts, clinical-rail-sections.ts, format.ts, checklist-rules.ts, spec-schema.ts, checklist-default.ts, encounter-history.ts, visit-facts.ts.

## Interface
- [spec-values.ts:emptyValue], [spec-values.ts:fieldsOf], [spec-values.ts:seedValues], [spec-values.ts:withoutHidden], [spec-values.ts:isVisible], [spec-values.ts:isBlank], [spec-values.ts:isRequired], [spec-values.ts:rangeError], [spec-values.ts:outstandingOf], [spec-values.ts:missingKeys] document field value logic.
- [spec-values.ts:fieldPlaceholder], [spec-values.ts:fillParagraph], [spec-values.ts:dischargeSheetOf], [spec-values.ts:anticoagulantResumeText] text helpers.
- [spec-values.ts:substepStatusOf], [spec-values.ts:stepStatusOf], [spec-values.ts:isFiled], [spec-values.ts:isConsentSigned], [spec-values.ts:consentPrintOf] encounter status/consent helpers; type [spec-values.ts:ConsentPrint].
- [spec-schema.ts:buildDocSchema] zod schema from a DocSpec; type [spec-schema.ts:DocSchema].
- [checklist-default.ts:compareDefault], [checklist-default.ts:defaultPatch], [checklist-default.ts:showValue]; types [checklist-default.ts:DefaultRow], [checklist-default.ts:DefaultTag].
- [checklist-rules.ts:chipsStillInText] chosen chips still named in text.
- [session-defaults.ts:defaultKeys], [session-defaults.ts:readSessionDefault], [session-defaults.ts:writeSessionDefault], [session-defaults.ts:defaultScope] per-card defaults in sessionStorage.
- [card-patient.ts:toCardPatient] builds the patient card shape.
- [format.ts:formatSignedAt], [format.ts:signerLabel], [format.ts:noteTitle], [format.ts:breakLongWords], [format.ts:PRINT_CHUNK], [format.ts:PRINT_CHUNK_FALLBACKS].
- [note-values.ts:NOTE_DATE], [note-values.ts:parseNoteDate], [note-values.ts:displayAutoValue], [note-values.ts:splitLookupValue], [note-values.ts:joinLookupValue], [note-values.ts:vitalsGrid], [note-values.ts:nextBadDates].
- [clinical-rail-sections.ts:railSections] sections from the clinical summary; item builders [clinical-rail-sections.ts:medicationItems], [clinical-rail-sections.ts:diagnosisItems], [clinical-rail-sections.ts:allergyItems], [clinical-rail-sections.ts:medicalItems], [clinical-rail-sections.ts:surgicalItems], [clinical-rail-sections.ts:socialItems], [clinical-rail-sections.ts:documentItems], [clinical-rail-sections.ts:vitalItems], [clinical-rail-sections.ts:medicationSource].
- [clinical-rail-sections.ts:copyPlan], [clinical-rail-sections.ts:findNoteField], [clinical-rail-sections.ts:itemLine], [clinical-rail-sections.ts:noteLineOf], [clinical-rail-sections.ts:sectionText], [clinical-rail-sections.ts:vitalTableRow], [clinical-rail-sections.ts:vitalsTableFromSets]; constants [clinical-rail-sections.ts:RAIL_NOTE_FIELD], [clinical-rail-sections.ts:VITALS_NOTE_FIELDS], [clinical-rail-sections.ts:SOCIAL_NOTE_TEXT], [clinical-rail-sections.ts:LINKABLE_SECTIONS]; types [clinical-rail-sections.ts:RailItem], [clinical-rail-sections.ts:RailSection], [clinical-rail-sections.ts:CopyStep], [clinical-rail-sections.ts:CopyTry].
- [encounter-history.ts:historyEntries], [encounter-history.ts:visitNoteLines], [encounter-history.ts:procedureLines], [encounter-history.ts:entryText]; type [encounter-history.ts:HistoryEntry].
- [visit-facts.ts:visitFacts], [visit-facts.ts:visitSeeds].

## Invariants
- A blank is undefined, null, false, whitespace-only string or empty array; 0 is an answer [spec-values.ts:isBlank].
- A hidden field's answer is cleared and unknown keys are dropped before filing [spec-values.ts:withoutHidden].
- A retired field is visible only when it holds an answer [spec-values.ts:isVisible].
- Outstanding and missing keys are judged only on visible fields, mirroring the server [spec-values.ts:outstandingOf].
- A `checks` answer stored as a string opens as a one-item list [spec-values.ts:seedValues].
- The doc schema checks only wrong values (range, length, future time), never missing ones [spec-schema.ts:buildDocSchema].
- Use Default writes blanks always and differing answers only when overwrite is true [checklist-default.ts:defaultPatch].
- sessionStorage failures never throw; they yield no default [session-defaults.ts:readSessionDefault].
- The card allergies are always empty and is_minor false [card-patient.ts:toCardPatient].
- Date rows file as YYYY-MM-DD; legacy formats are accepted on parse [note-values.ts:parseNoteDate].
- nextBadDates returns the same Set when nothing changed [note-values.ts:nextBadDates].
- A Resolved condition sorts after current ones and is tagged [clinical-rail-sections.ts:medicalItems].
- Vitals and medications never page; other sections report `more` [clinical-rail-sections.ts:railSections].
- A vitals Copy goes whole to single entry, else table row, else text box [clinical-rail-sections.ts:copyPlan].
- Rows from earlier sets are replaced so a set never shows twice [clinical-rail-sections.ts:vitalsTableFromSets].
- History excludes the current appointment and is sorted newest first [encounter-history.ts:historyEntries].
- Items whose label ends in " — items" are not copied [encounter-history.ts:answerLines].
- A signer label keeps a name that already contains a comma [format.ts:signerLabel].
- Consent is signed if check-in consent exists or the patient-consent document is signed [spec-values.ts:isConsentSigned].

## Side Effects
- Reads and writes `window.sessionStorage` key `dakota.encounter-default.<doc>.<section>` [session-defaults.ts:readSessionDefault], [session-defaults.ts:writeSessionDefault].
- Extends dayjs with customParseFormat at import [note-values.ts].
- No network, print or navigation.

## Verification
- Run: `npm test` (from frontend/)
