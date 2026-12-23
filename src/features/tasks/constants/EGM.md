# tasks/constants

## Overview
Labels, status/priority metadata, filter defaults and display helpers for tasks and recalls.

## Interface
- [tasks-constants.ts:TASK_TABS, allowedTabs, RECALL_READ, TASK_PRIORITY_META, TASK_STATUS_META, RECALL_STATUS_META, EMPTY_TASK_FILTERS, EMPTY_RECALL_FILTERS, activeTaskFilterCount, activeRecallFilterCount, nextStep, dueLabel, assigneeLabel, patientName, recallInterval, isAutoTask, isUnowned, DATE_PRESETS, presetDate]
- [recall-outreach.ts:OUTREACH_BADGE, SETUP_STEPS, isSetupStep] recall outreach agent design

## Invariants
- Pure module; permission-gated tabs filtered by allowedTabs.

## Side Effects
- None

## Verification
- Run: `npm test`
