# tasks/components

## Overview
Task worklist and recall UI: tables, filters, detail panel, forms, dialogs, letters.

## Interface
- [task-workspace.tsx:default] (exported as TaskWorkspace), [task-table.tsx:TaskTable, PatientCell], [recall-table.tsx], [task-detail-panel.tsx], [task-worklist-card.tsx], [task-form-dialog.tsx], [task-step-dialog.tsx], [task-reassign-dialog.tsx], [recall-form-drawer.tsx], [recall-send-dialog.tsx], [recall-letters-dialog.tsx], [recall-letter-sheet.tsx], filters panels, comments, timeline, chips
- [recall-outreach.tsx:default, OUTREACH_PARAM] the recall outreach agent design above the Recalls table: [recall-outreach-setup.tsx] (patients, message, approve), [recall-outreach-batch.tsx], [recall-outreach-patient.tsx], [recall-outreach-figures.tsx], [recall-outreach-styles.ts]
- [task-form-schema.ts:taskFormSchema, taskEditSchema, emptyTaskForm, taskFormFrom]; [recall-form-schema.ts:recallFormSchema, EMPTY_RECALL_FORM]

## Invariants
- Presentational; data/mutations are passed in from hooks. Form defaults ship with schemas.
- The outreach agent shows on Task Management's Recalls tab only (not in a chart, not in Settings > Reports) and only on the dummy data. Its screen is the `outreach` URL parameter; approving changes no recall.

## Side Effects
- Recall letter printing; callbacks trigger mutations.

## Verification
- Run: `npm test`
