# constants

## Overview
Static definitions and pure helpers for the encounter feature: the seven-step rail and its substeps, toast copy, permission codes, the log (table plus dialog) definitions with a zod schema builder, the procedure report helpers and diagram geometry, and the clinic visit-note template flattening. Files: steps.ts, messages.ts, permissions.ts, logs.ts, report.ts, visit-note-templates.ts.

## Interface
- [steps.ts:STEPS] the seven steps (checklist, intra, pre-anaesthesia, post-anaesthesia, procedure, checkout, post-procedure) with label, role, substeps; [steps.ts:stepById] looks one up.
- [steps.ts:INTRA_SUBSTEPS], [steps.ts:PROCEDURE_SUBSTEPS], [steps.ts:POST_PROCEDURE_SUBSTEPS] substep lists; types [steps.ts:StepKey], [steps.ts:Step], [steps.ts:Substep], [steps.ts:IntraTab], [steps.ts:ProcedureSubstep], [steps.ts:PostProcedureTab].
- [steps.ts:tabsOf] substeps as tab options; [steps.ts:substepOr] the named substep or the first.
- [messages.ts:MSG] every toast string or builder (signed, saved, failed*, consentFirst, checklistFirst, pdfFailed, etc.).
- [permissions.ts:DOC_SAVE_PERMISSION], [permissions.ts:DOC_SIGN_PERMISSION], [permissions.ts:LOG_PERMISSION] permission requirements by doc key / log key; [permissions.ts:REPORT_PERMISSION], [permissions.ts:PRINT_PROCEDURE_FORMS], [permissions.ts:SET_DEFAULT_PERMISSION] single codes.
- [logs.ts:LOGS] LogDef per LogKey (times, vitals, aldrete, iv, oxygen, meds-given, med-orders, specimens, complications, letters); types [logs.ts:LogKey], [logs.ts:LogRow], [logs.ts:LogField], [logs.ts:LogFieldType], [logs.ts:LogColumn], [logs.ts:LogDef], [logs.ts:LogDay].
- [logs.ts:buildLogSchema] zod schema from fields; [logs.ts:logFormValues] form defaults / row to strings; [logs.ts:logPayload] form values to API payload; [logs.ts:logLabel], [logs.ts:isVisibleField], [logs.ts:logPlaceholder] field helpers.
- [logs.ts:isFutureTime], [logs.ts:parseAmount], [logs.ts:nowSeconds], [logs.ts:onReport], [logs.ts:medTotal], [logs.ts:withdrawalLabel], [logs.ts:letterDelivery], [logs.ts:ivRateLabel], [logs.ts:ivSolutionLabel], [logs.ts:ivSolutionOf], [logs.ts:medRouteLabel], [logs.ts:doseOptions], [logs.ts:isReversal], [logs.ts:propofolWarning] value formatters and rules.
- [logs.ts:PHASES], [logs.ts:RAMSAY], [logs.ts:ALDRETE_CATEGORIES], [logs.ts:ALDRETE_THRESHOLD], [logs.ts:IV_SOLUTIONS], [logs.ts:IV_RATES], [logs.ts:MED_ROUTES], [logs.ts:CUSTOM_DOSE], [logs.ts:OXYGEN_DELIVERY], [logs.ts:OXYGEN_FLOWS], [logs.ts:WASTE_REASONS], [logs.ts:ENCOUNTER_COMPLICATION_TYPES], [logs.ts:ENCOUNTER_SEVERITIES], [logs.ts:SPECIMEN_LABS], [logs.ts:REVERSAL_AGENTS], [logs.ts:QUICK_DOSES], [logs.ts:NURSING_TIMES], [logs.ts:RETIRED_MARKERS], [logs.ts:OTHER_RECIPIENT] option constants.
- [report.ts:ReportRow], [report.ts:PerformedProcedure], [report.ts:FindingValues], [report.ts:HemostasisValue], [report.ts:SesCdValue] report types (plus re-exported SDK catalog types).
- [report.ts:performedFromMaster], [report.ts:typedProcedure], [report.ts:modifiersOf], [report.ts:fourBoxes], [report.ts:procedureRowProblem] procedure-row helpers.
- [report.ts:detailShown], [report.ts:findingFieldShown], [report.ts:findingFieldChoices], [report.ts:findingFieldsOf], [report.ts:findingDetails], [report.ts:composeNote], [report.ts:COMPOSERS], [report.ts:polypectomyNote] finding-field logic.
- [report.ts:bbpsTotal], [report.ts:sesCdScore], [report.ts:sesCdGrade], [report.ts:sesCdText], [report.ts:hemostasisText], [report.ts:doseTotal], [report.ts:doseText], [report.ts:recallText], [report.ts:recallChoices], [report.ts:findingsImpression], [report.ts:followedImpression] scoring and text helpers.
- [report.ts:COLON_DIAGRAM], [report.ts:COLON_REGIONS], [report.ts:EGD_DIAGRAM], [report.ts:EGD_REGIONS], [report.ts:SIGMOID_DIAGRAM], [report.ts:SIGMOID_REGIONS] diagram images and polygons; [report.ts:MAX_UNITS], [report.ts:MAX_MODIFIERS], [report.ts:MAX_BLOOD_LOSS_ML], [report.ts:QUALITY_TYPE], [report.ts:BBPS_TYPE] limits and type names.
- [visit-note-templates.ts:toVisitNoteTemplate] flattens a Settings NoteTemplate into sections/fields; [visit-note-templates.ts:templateForCareType] picks the default template.
- [visit-note-templates.ts:isAnswered], [visit-note-templates.ts:hasAnswers], [visit-note-templates.ts:emptySections], [visit-note-templates.ts:autoFieldValue], [visit-note-templates.ts:isTableValue], [visit-note-templates.ts:isLookup] answer predicates.
- [visit-note-templates.ts:withSeeds], [visit-note-templates.ts:carryAnswers], [visit-note-templates.ts:appendNoteLines], [visit-note-templates.ts:applyNoteInsert] value transforms; types [visit-note-templates.ts:VisitNoteField], [visit-note-templates.ts:VisitNoteSection], [visit-note-templates.ts:VisitNoteTemplate], [visit-note-templates.ts:VisitNoteValue], [visit-note-templates.ts:VisitNoteFacts], [visit-note-templates.ts:LookupKind], [visit-note-templates.ts:NoteInsert].

## Invariants
- STEPS lists seven steps in rail order [steps.ts:STEPS].
- A step's substeps are listed once; rail, tab strip and routing read them [steps.ts:INTRA_SUBSTEPS].
- substepOr falls back to the step's first substep [steps.ts:substepOr].
- Permission maps are UX only; the API refuses either way [permissions.ts:DOC_SAVE_PERMISSION].
- Every sign permission also accepts `encounters.sign_encounter` [permissions.ts:DOC_SIGN_PERMISSION].
- A log with no tab on a biopsy belongs only to the home tab [logs.ts:onReport].
- `served()` omits retired values and its `labels` map must cover every enum value (type-checked) [logs.ts:served].
- Times are not future when the encounter day is earlier than today [logs.ts:isFutureTime].
- parseAmount requires a positive number with optional unit [logs.ts:parseAmount].
- Hidden fields are sent as null (number/combo) or '' [logs.ts:logPayload].
- "Other" recipient is replaced by recipient_other and routes become {via,to} objects [logs.ts:logPayload].
- Sent letters are not editable [logs.ts:LOGS].
- Toggle/yesno fields skip required checks [logs.ts:buildLogSchema].
- Systolic must exceed diastolic; Amount wasted may not exceed dose in the same unit [logs.ts:buildLogSchema].
- MAX_UNITS = 99, MAX_MODIFIERS = 4, MAX_BLOOD_LOSS_ML = 5000 [report.ts:MAX_UNITS].
- fourBoxes always returns four modifier boxes [report.ts:fourBoxes].
- typedProcedure only accepts a text that opens with a CPT/HCPCS-shaped code [report.ts:typedProcedure].
- followedImpression returns null when the current text was typed over [report.ts:followedImpression].
- sesCdText returns '' while nothing is scored [report.ts:sesCdText].
- A Text template row heads nothing after it; only a Section Header does [visit-note-templates.ts:toVisitNoteTemplate].
- Layout rows ask nothing [visit-note-templates.ts:toVisitNoteTemplate].
- The template's default text gives way to the visit's seed [visit-note-templates.ts:withSeeds].
- Header (`auto`) sections are never counted as empty [visit-note-templates.ts:emptySections].
- applyNoteInsert returns null when the insert does not fit the field kind [visit-note-templates.ts:applyNoteInsert].

## Side Effects
None. (logs.ts reads the clock via dayjs in [logs.ts:isFutureTime], [logs.ts:nowSeconds], and default-value functions; no network, storage or navigation.)

## Verification
- Run: `npm test` (from frontend/)
