# hooks

## Overview
Data hooks for the Settings feature, grouped into six child directories by settings area, plus the AI Agents design's `useAiAgents` and one shared hook, `useCsvDownload`, which wraps "fetch a CSV from the API and hand it to the browser" behind a single busy flag. Master and practice children use it for exports; all children share `toggleSort` and `useMasterServerTable` from master-hooks.

## Interface
- `useCsvDownload<A extends unknown[]>(fetchCsv: (...args: A) => Promise<{ data?: unknown }>, filename: (...args: A) => string, onError: (message: string) => void, fallbackMessage: string): { download: (...args: A) => Promise<void>; isBusy: boolean }` [use-csv-download.ts:useCsvDownload]
- `useAiAgents(): { agents, save(id, choice) }`, with `doneBy(step, mode)`, `waitingSteps(agent, mode)`, `readiness(agent)`, `MODE_LABEL` - the AI Agents design; empty without the dummy data [use-ai-agents.ts:useAiAgents]
- Children: [appointment-hooks/EGM.md](appointment-hooks/EGM.md) (availability, block days, slots, types, statuses, cancellation policy, CPT search) [appointment-hooks/EGM.md:Overview]
- [audit-hooks/EGM.md](audit-hooks/EGM.md) (read-only audit log) [audit-hooks/EGM.md:Overview]
- [documents-hooks/EGM.md](documents-hooks/EGM.md) (macros, note templates, template fields) [documents-hooks/EGM.md:Overview]
- [master-hooks/EGM.md](master-hooks/EGM.md) (shared table hook, master entity lists, import/export, favourites) [master-hooks/EGM.md:Overview]
- [practice-hooks/EGM.md](practice-hooks/EGM.md) (locations, print configs, profiles, users, roles, permissions) [practice-hooks/EGM.md:Overview]
- [provider-hooks/EGM.md](provider-hooks/EGM.md) (patient flags) [provider-hooks/EGM.md:Overview]

## Invariants
- `download` sets busy before the fetch and clears it in `finally`, whether the fetch succeeds or fails [use-csv-download.ts:useCsvDownload]
- The CSV body is `String(response.data ?? '')`; `filename` receives the same arguments as `fetchCsv` [use-csv-download.ts:useCsvDownload]
- Fully autonomous turns `staff` steps into agent steps and never touches `person` steps; changes stay in memory until a refresh and affect no other screen [use-ai-agents.ts:doneBy] [use-ai-agents.ts:useAiAgents]
- Failures never throw: they go to `onError(describeApiError(error, fallbackMessage))` [use-csv-download.ts:useCsvDownload]

## Side Effects
- Calls the supplied `fetchCsv` (an SDK function) then `downloadCsv(filename, text)` from `lib/csv`, triggering a browser download [use-csv-download.ts:useCsvDownload]
- Error sentence is delivered to the caller's `onError` (the page's snackbar or local state); no toast of its own [use-csv-download.ts:useCsvDownload]
- No query invalidation (None) [use-csv-download.ts:useCsvDownload]

## Files
| file | role |
|---|---|
| use-ai-agents.ts | AI Agents design state and rules |
| use-csv-download.ts | Shared CSV download hook with busy flag |
| appointment-hooks/ | Appointments settings hooks |
| audit-hooks/ | Audit log hook |
| documents-hooks/ | Documents settings hooks |
| master-hooks/ | Master data hooks and shared table helper |
| practice-hooks/ | Practice settings hooks |
| provider-hooks/ | Provider patient flags hook |

## Verification
Run `npm test` from `frontend/`.
