# tasks/data

## Overview
Design samples for agents that have no backend yet.

## Interface
- [recall-outreach-data.ts:SAMPLE_OUTREACH, SAMPLE_DAYS, SECOND_EMAIL_DAY, CALL_DAY, LEAVE_OUT_RULES, CLINIC_EMAILS, FIRST_NAME, LIST_BUILT, shownDay, eventTime] the Recall Outreach Agent's overdue recalls and what happens to each patient

## Invariants
- `dummy-data/data/tasks.ts` lists the same recalls; patients, providers and recall types are the dummy data's own (`use-recall-outreach.test.ts` holds that).
- Dates are days from today, so the demo never goes stale. The emails never name a procedure or condition.

## Side Effects
- None

## Verification
- Run: `npm test`
