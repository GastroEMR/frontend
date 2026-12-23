# data

## Overview

Client-side static configuration for Settings. `settings-cards.ts` defines the landing grid of six groups, plus AI Agents on the dummy data, and their row links; this is navigation, so it stays client-side. Print preview fixtures live in the `practice-data` child.

## Interface

- `settingsCards: SettingsCard[]` - ordered groups with `id`, `title`, `icon`, `items` [settings-cards.ts:settingsCards]
- `SAMPLE_AI_AGENTS: AiAgent[]` - design samples: eight agents, their steps (`by` agent, staff or person, with a `rule`), mode, `unfinishedTo`, `waitLimit`, last week's counts, recent activity [ai-agents.ts:SAMPLE_AI_AGENTS]
- `TEAMS`, `WAIT_LIMITS` and types `AgentMode`, `StepBy`, `AgentStep`, `Team`, `WaitLimit` [ai-agents.ts:TEAMS]
- Child: [practice-data](./practice-data/EGM.md) - sample documents for print previews

## Invariants

- Group order is appointment, practice, provider, master, documents, reports [settings-cards.ts:settingsCards]
- Row paths follow `/settings/<card id>/<slug>`; card ids are `appointment`, `practice`, `provider`, `master`, `documents`, `reports` [settings-cards.ts:settingsCards]
- Master rows are data-import, icd-10-codes, cpt-codes ("Procedure"), payer, instrument, clinician-directory, pharmacy, recall-type [settings-cards.ts:settingsCards]
- Provider "Notification" row and the entire Billing group (Fee Schedule) are commented out, not deleted [settings-cards.ts:settingsCards]
- Reports group rows are time-reports, recall-reports, audit-logs, complications (change request #43) [settings-cards.ts:settingsCards]
- The `ai-agents` card (row "Manage Agents") is last and exists only when `VITE_USE_DUMMY_DATA` is `'true'` [settings-cards.ts:settingsCards]
- Every staff and person step carries a `rule`; `use-ai-agents.test.ts` holds that [ai-agents.ts:SAMPLE_AI_AGENTS]

## Side Effects

None [settings-cards.ts:settingsCards]

## Files

| File | Role |
|---|---|
| ai-agents.ts | AI Agents design samples |
| settings-cards.ts | Landing grid groups and row links |
| [practice-data/](./practice-data/EGM.md) | Print preview sample documents |

## Verification

Run `npm test` from `frontend/`.
