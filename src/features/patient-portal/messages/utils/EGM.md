# utils

## Overview
Pure formatting helpers for the patient Messages screen: builds the day-grouped, run-aware row list for a thread log, labels list rows by time, and derives a thread's display name/avatar and initials parts.

## Interface
- [thread-format.ts:LogRow] Row type: `message`, `run` flag, optional `day` label.
- [thread-format.ts:logRows] Turns messages (oldest first) into `LogRow[]`.
- [thread-format.ts:whenLabel] List-row time label from an ISO string.
- [thread-format.ts:threadIdentity] `{ name, avatarUrl }` for a thread.
- [thread-format.ts:nameParts] Splits a name into `firstName` and `lastName`.

## Invariants
- A row has a `day` label exactly when it is the first row or its calendar day differs from the previous row; labels are "Today", "Yesterday" or `DD MMM YYYY`. [thread-format.ts:logRows]
- `run` is true only when the previous row is the same calendar day and the same sender; "mine" is one sender, others key on participant id, falling back to sender name. [thread-format.ts:logRows]
- `whenLabel` returns '' for null; a time (`h:mm A`) for today, a weekday name within the last six days, else `DD MMM`. [thread-format.ts:whenLabel]
- A GROUP thread is named by its subject (fallback "Group") with no avatar; otherwise by the participant's person, fallback "Care team". [thread-format.ts:threadIdentity]
- `nameParts` uses the first word as first name and the last word as last name (empty when single word). [thread-format.ts:nameParts]

## Side Effects
None

## Verification
- Run `npm test` from frontend/.
