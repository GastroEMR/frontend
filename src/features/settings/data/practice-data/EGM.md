# practice-data

## Overview

Preview fixtures for the print-configuration screens: sample documents a letterhead is judged over. The seeded configurations that used to live here are gone; they are served by the print-configurations endpoint.

## Interface

- `SampleField` - labelled block `{label, value}` [practice-print-mock-data.ts:SampleField]
- `SampleDocument` - `{id, label, title, fields}` [practice-print-mock-data.ts:SampleDocument]
- `SAMPLE_DOCUMENTS` - five sample documents [practice-print-mock-data.ts:SAMPLE_DOCUMENTS]

## Invariants

- Document ids in order: `clinical-note`, `prescription`, `referral`, `statement`, `receipt` [practice-print-mock-data.ts:SAMPLE_DOCUMENTS]
- Each document has four fields [practice-print-mock-data.ts:SAMPLE_DOCUMENTS]
- Fixtures are preview-only, not API data, and have no endpoint [practice-print-mock-data.ts:SAMPLE_DOCUMENTS]

## Side Effects

None [practice-print-mock-data.ts:SAMPLE_DOCUMENTS]

## Files

| File | Role |
|---|---|
| practice-print-mock-data.ts | Sample documents for print previews |

## Verification

Run `npm test` from `frontend/`.
