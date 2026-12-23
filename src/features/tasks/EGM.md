# tasks

## Overview
Task management and patient recalls.

## Interface
- [routes.tsx:tasksRoutes] (`/task-management`); [index.ts] exports tasksRoutes, useTaskSummary, Task/Recall/TaskEvent types, RECALL_READ, RECALL_STATUS_META, TaskWorkspace
- [types.ts] TaskTab, TaskSortKey, RecallSortKey, TaskFilters, RecallFilters, Recipient
- Children: [./hooks/EGM.md](./hooks/EGM.md), [./constants/EGM.md](./constants/EGM.md), [./pages/EGM.md](./pages/EGM.md), [./components/EGM.md](./components/EGM.md), [./data/EGM.md](./data/EGM.md)

## Invariants
- Other features import via `index.ts` only.

## Side Effects
- Task/recall API calls.

## Verification
- Run: `npm test`
