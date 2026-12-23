# tasks/components

## Overview
Task worklist and recall UI: tables, filters, detail panel, forms, dialogs, letters.

## Interface
- [task-workspace.tsx:default] (exported as TaskWorkspace), [task-table.tsx:TaskTable, PatientCell], [recall-table.tsx], [task-detail-panel.tsx], [task-worklist-card.tsx], [task-form-dialog.tsx], [task-step-dialog.tsx], [task-reassign-dialog.tsx], [recall-form-drawer.tsx], [recall-send-dialog.tsx], [recall-letters-dialog.tsx], [recall-letter-sheet.tsx], filters panels, comments, timeline, chips
- [task-form-schema.ts:taskFormSchema, taskEditSchema, emptyTaskForm, taskFormFrom]; [recall-form-schema.ts:recallFormSchema, EMPTY_RECALL_FORM]

## Invariants
- Presentational; data/mutations are passed in from hooks. Form defaults ship with schemas.

## Side Effects
- Recall letter printing; callbacks trigger mutations.

## Verification
- Run: `npm test`
