# tasks/hooks

## Overview
Query/mutation hooks for tasks and recalls.

## Interface
- [tasks-use-tasks.ts:useTasks, taskListParams, toApiTaskPatch, toApiTaskCreate]; [tasks-use-recalls.ts:useRecalls, toApiRecall, defaultDueDate]
- [tasks-use-task-detail.ts:useTaskDetail, useTaskVerbs]; [tasks-use-summary.ts:useTaskSummary]; [tasks-use-pickers.ts:useRecipientOptions, recipientKey]; [tasks-cache.ts:invalidateTasks]
- [use-recall-outreach.ts:useRecallOutreach, HAS_RECALL_OUTREACH, batchOf, progressOf, emailLock, privateWord] recall outreach agent design: what staff did with the sample batch, kept until a refresh

## Invariants
- Mutations call invalidateTasks to refresh lists/detail.

## Side Effects
- SDK network calls; React Query cache invalidation.

## Verification
- Run: `npm test`
