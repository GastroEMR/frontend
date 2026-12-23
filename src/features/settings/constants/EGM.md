# constants

## Overview

Fixed vocabularies, limits, tab ids and display metadata for Settings, grouped by area. Tab ids double as URL segments and match the row links in `data/settings-cards.ts`. Details for each area are in the child contracts below; this directory has no files of its own.

## Interface

- [appointment-constants](./appointment-constants/EGM.md) - appointment tabs, duration limits, availability helpers, status and cancellation limits
- [audit-constants](./audit-constants/EGM.md) - audit page size, category/outcome chip meta
- [documents-constants](./documents-constants/EGM.md) - template kinds, types, group labels, row property options
- [master-constants](./master-constants/EGM.md) - master tabs, select vocabularies, CSV import guides
- [practice-constants](./practice-constants/EGM.md) - practice tabs, locations, roles, permissions helpers, users, print configuration
- [provider-constants](./provider-constants/EGM.md) - provider tabs (Notification tab disabled)

## Invariants

- Tab ids are URL segments: appointment `availability|types|status|cancellation-policy`, practice `profile|locations|users|roles|print-configuration`, provider `profile|practice|patient-flag`, master has eight ids [appointment-constants/EGM.md:APPOINTMENT_TAB_IDS] [practice-constants/EGM.md:PRACTICE_TAB_IDS] [provider-constants/EGM.md:PROVIDER_TAB_IDS] [master-constants/EGM.md:MASTER_TAB_IDS]
- Every list page size is 10 except the role picker, which is 200 [audit-constants/EGM.md:AUDIT_ROWS_PER_PAGE] [practice-constants/EGM.md:ALL_ROLES_PAGE_SIZE]
- Default tabs: appointment `availability`, practice `profile`, provider `profile`, master `icd-10-codes` [appointment-constants/EGM.md:APPOINTMENT_TAB_ID_DEFAULT] [practice-constants/EGM.md:PRACTICE_TAB_ID_DEFAULT] [provider-constants/EGM.md:PROVIDER_TAB_ID_DEFAULT] [master-constants/EGM.md:DEFAULT_MASTER_TAB]

## Side Effects

None. Every child exports static values or pure functions [appointment-constants/EGM.md:Side Effects] [master-constants/EGM.md:Side Effects] [practice-constants/EGM.md:Side Effects]

## Files

| Directory | Role |
|---|---|
| [appointment-constants/](./appointment-constants/EGM.md) | Appointment and availability constants |
| [audit-constants/](./audit-constants/EGM.md) | Audit log meta |
| [documents-constants/](./documents-constants/EGM.md) | Note template constants |
| [master-constants/](./master-constants/EGM.md) | Master list and import constants |
| [practice-constants/](./practice-constants/EGM.md) | Practice, location, role, user, print constants |
| [provider-constants/](./provider-constants/EGM.md) | Provider tab constants |

## Verification

Run `npm test` from `frontend/`.
