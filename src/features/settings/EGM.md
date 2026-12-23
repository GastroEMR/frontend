# Settings Feature

## Overview
The Settings area of the app: a card landing page plus one page per card (appointment, provider, practice, master data, documents/templates, reports). Pages are lazy-loaded and registered as routes. Code is grouped by domain (`appointment`, `provider`, `practice`, `master`, `documents`, `audit`) across `components/`, `hooks/`, `constants/` subfolders, with shared types in `types.ts`.

## Interface
- Routes: `settingsRoutes` [routes.tsx:settingsRoutes], exported from [index.ts].
  - `/settings`, `/settings/appointment[/:tab]`, `/settings/appointment/availability/:providerId/:tab?`, `/settings/provider[/:tab]`, `/settings/practice[/:tab]`, `/settings/practice/locations/:locationId`, `/settings/practice/roles/:roleId`, `/settings/master/:tab`, `/settings/documents/note-templates[/:templateId]`, `/settings/documents/macros`, `/settings/reports/:tab`.
  - Redirects: `/settings/master` to the default master tab, `/settings/reports` to `time-reports`, `/settings/audit-log/all-activity` to `/settings/reports/audit-logs`, `/settings/billing/fee-schedule` to `/settings/master/cpt-codes`, `/settings/time-clock/report` to `/reports/time`.
  - `/settings/ai-agents/manage` exists only on the dummy data [routes.tsx:AiAgentsPage].
  - `/settings/*` falls through to `SectionPlaceholder` [routes.tsx].
- Landing page: `SettingsCard`, `settingsCards` [index.ts, data/settings-cards.ts].
- Pages (default exports in `pages/`): settings, appointment, appointment-availability, provider, practice, practice-location, practice-role, master, note-templates, note-template-builder, settings-reports, audit-log.
- Shared with the Profile feature and others, re-exported from [index.ts]: `AddProviderDrawer`, `AddUserDrawer`, `PracticeProfileSkeleton`, `usePracticeProfiles`, `useDefaultPrintConfiguration`, `fromApiPrintConfiguration`, `LetterheadBand`, `PracticePrintHeader`, `usePrintPaper`, `PrintSheetPreview`, `usePracticeFieldValues`, print constants (`FOOTER_FIELD_OPTIONS`, `PRACTICE_FIELD_OPTIONS`, `marginInchesOf`, `footerOf`, `TEXT_SIZE_PX`, `letterheadRowSx`, ...), types `PrintConfiguration`, `FooterFieldKey`, `PracticeFieldKey`.
- Shared UI building blocks in `components/`: `settings-card`, `settings-repeater-card`, `settings-form-section`, `settings-detail-drawer`, `settings-stacked-field`, `settings-state-select`, `settings-tone-chip`.
- Address mapping: `toApiAddress`, `fromApiAddress` [address-api.ts].
- `useCsvDownload(fetchCsv, filename, onError, fallbackMessage)` returns `{ download, isBusy }` [hooks/use-csv-download.ts].

## Invariants
- Specific routes are declared before the `/settings/*` wildcard [routes.tsx].
- All page components are `lazy()` imports [routes.tsx].
- Addresses cross the API boundary only through `toApiAddress` / `fromApiAddress`; blanks are `''`, never undefined, so edits can clear a line [address-api.ts].
- Exports consumed by other features (see Interface) must stay in sync with the originals; the Profile feature reuses the same drawers rather than copying them [index.ts].
- The generated SDK (`src/sdk`) is imported, never edited.

## Side Effects
- `useCsvDownload` calls the supplied fetcher, triggers a browser file download via `downloadCsv`, and reports failures via `onError` [hooks/use-csv-download.ts].
- Hooks in `hooks/*-hooks/` call the generated SDK API clients (network) for their domain; pages and drawers mutate server state through them.

## Subdirectories
- [components/](./components/EGM.md): shared `settings-*` primitives plus per-domain children: [appointment](./components/appointment-components/EGM.md), [audit](./components/audit-components/EGM.md), [documents](./components/documents-components/EGM.md), [master](./components/master-components/EGM.md), [practice](./components/practice-components/EGM.md), [provider](./components/provider-components/EGM.md).
- [hooks/](./hooks/EGM.md): `useCsvDownload` plus [appointment](./hooks/appointment-hooks/EGM.md), [audit](./hooks/audit-hooks/EGM.md), [documents](./hooks/documents-hooks/EGM.md), [master](./hooks/master-hooks/EGM.md), [practice](./hooks/practice-hooks/EGM.md), [provider](./hooks/provider-hooks/EGM.md) data hooks.
- [pages/](./pages/EGM.md): route-level screens.
- [constants/](./constants/EGM.md): [appointment](./constants/appointment-constants/EGM.md), [audit](./constants/audit-constants/EGM.md), [documents](./constants/documents-constants/EGM.md), [master](./constants/master-constants/EGM.md), [practice](./constants/practice-constants/EGM.md), [provider](./constants/provider-constants/EGM.md).
- [data/](./data/EGM.md): `settings-cards.ts` and [practice-data/](./data/practice-data/EGM.md).

## Verification
- Run: `npm test` (vitest run, from `frontend/`)
