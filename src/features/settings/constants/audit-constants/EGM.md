# audit-constants

## Overview

Display metadata for the Settings audit log: page size, label and chip tone per event category and outcome, and the option lists the filter panel renders.

## Interface

- `AUDIT_ROWS_PER_PAGE` [audit-constants.ts:AUDIT_ROWS_PER_PAGE]
- `AUDIT_CATEGORY_META` - label and `ChipTone` per `AuditCategory` [audit-constants.ts:AUDIT_CATEGORY_META]
- `AUDIT_OUTCOME_META` - label and tone per `AuditOutcome` [audit-constants.ts:AUDIT_OUTCOME_META]
- `AUDIT_CATEGORY_OPTIONS` - `{value,label}` derived from the category meta keys [audit-constants.ts:AUDIT_CATEGORY_OPTIONS]
- `AUDIT_OUTCOME_OPTIONS` - `{value,label}` derived from the outcome meta keys [audit-constants.ts:AUDIT_OUTCOME_OPTIONS]

## Invariants

- Page size is 10 [audit-constants.ts:AUDIT_ROWS_PER_PAGE]
- Categories: `phi-read` "PHI Read" warning, `phi-write` "PHI Write" positive, `auth` "Auth" informative, `admin` "Admin" neutral, `export` "Export" brand [audit-constants.ts:AUDIT_CATEGORY_META]
- Outcomes: `success` positive, `failure` negative [audit-constants.ts:AUDIT_OUTCOME_META]
- Option lists follow the key order of the meta objects, so reordering meta reorders the filter panel [audit-constants.ts:AUDIT_CATEGORY_OPTIONS] [audit-constants.ts:AUDIT_OUTCOME_OPTIONS]

## Side Effects

None [audit-constants.ts:AUDIT_CATEGORY_META]

## Files

| File | Role |
|---|---|
| audit-constants.ts | Audit page size, category/outcome meta, filter options |

## Verification

Run `npm test` from `frontend/`.
