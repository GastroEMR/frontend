# complications

## Overview
Complications tracker (list, filters, stats, view/create/edit drawers, print sheet). Now rendered as the Settings -> Reports Complications tab; the old `/complications` URL redirects there. Subfolders: `pages/`, `components/`, `hooks/`, `constants/`. No child contract files.

## Interface
- `complicationsRoutes` [routes.tsx]: `/complications` -> `<Navigate to="/settings/reports/complications" replace>`.
- Exports [index.ts]: `complicationsRoutes`, type `Complication` (alias of SDK `Complication`).
- Types [types.ts]: `ComplicationSortKey`, `ComplicationFilters`.
- Hooks: `useComplications`, `useComplicationSummary`, `invalidateComplications` [hooks/].
- Helpers: `complicationListParams`, `toApiComplication`, `fromApi`, `toEncounterComplication`.

## Invariants
- API row is the feature row; no field renaming [types.ts].
- `physicians` filter matches only rows mirrored from an encounter [types.ts].
- After any mutation, both list and summary queries must be invalidated [hooks/complications-cache.ts:invalidateComplications].

## Side Effects
- Network via `src/sdk/complications` (and `sdk/encounters`) hooks; query cache invalidation; print sheet.

## Verification
- Run: `npm test` (from `frontend/`)
