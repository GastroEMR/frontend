# practice-constants

## Overview

Constants for Settings > Practice: tab ids and select vocabularies for the profile, location option lists and limits, role limits and labels, permission-code string helpers (the catalog itself comes from the API), user/provider form vocabularies and chip metadata, and print-configuration vocabularies, sample text, band-height ranges and the `footerOf` helper.

## Interface

- `PRACTICE_TAB_IDS`, `PRACTICE_TABS`, `PRACTICE_TAB_ID_DEFAULT` [practice-constants.ts:PRACTICE_TAB_IDS]
- Profile selects: `SPECIALTY_OPTIONS`, `PLACE_OF_SERVICE_OPTIONS`, `ID_QUALIFIER_OPTIONS`, `TIME_ZONE_OPTIONS`, `US_STATE_OPTIONS`, `TAX_ID_TYPE_OPTIONS` [practice-constants.ts:SPECIALTY_OPTIONS]
- Locations: `LOCATION_ROWS_PER_PAGE`, `BUSINESS_UNIT_OPTIONS`, `LOCATION_STATUS_OPTIONS`, `CONTACT_NUMBER_TYPE_OPTIONS`, `LOCATION_COLOR_OPTIONS`, `EMPTY_LOCATION_IDENTIFIERS` [location-constants.ts:EMPTY_LOCATION_IDENTIFIERS]
- Roles: `ROLE_ROWS_PER_PAGE`, `ALL_ROLES_PAGE_SIZE`, `ROLE_TYPE_LABELS`, `ROLE_TYPE_OPTIONS`, `ROLE_NAME_MAX_LENGTH`, `ROLE_DESCRIPTION_MAX_LENGTH` [role-constants.ts:ALL_ROLES_PAGE_SIZE]
- Permission helpers: `moduleOf`, `sectionOf`, `moduleLabelOf`, `isNotifyCode`, `applyNotifyRule` [permission-catalog.ts:applyNotifyRule]
- Users: `USER_ROWS_PER_PAGE`, `USER_STATUS_META`, `USER_TYPE_META`, `CLINICAL_ROLES`, `USER_ROLES`, `roleTone`, `CREDENTIALING_STATUS_META`, `LANGUAGE_OPTIONS` [user-constants.ts:roleTone]
- Provider form options: `NAME_PREFIX_OPTIONS`, `NAME_SUFFIX_OPTIONS`, `PROVIDER_TITLE_OPTIONS`, `GENDER_OPTIONS`, `IDENTIFICATION_TYPE_OPTIONS`, `PROVIDER_NOTES_MAX_LENGTH` [user-constants.ts:PROVIDER_TITLE_OPTIONS]
- Print: `PRINT_*` options and limits, `PAPER_SIZE_LABELS`, `PAPER_RATIOS`, `MARGIN_FRACTIONS`, `PRACTICE_FIELD_OPTIONS`, `FOOTER_FIELD_OPTIONS`, `HEADER_HEIGHT_RANGE`, `FOOTER_HEIGHT_RANGE` [print-constants.ts:PRACTICE_FIELD_OPTIONS]
- Print helpers: `letterheadRowSx`, `footerOf`, `marginInchesOf`, re-export `PAPER_INCHES` [print-constants.ts:footerOf]

## Invariants

- Tab ids in order: profile, locations, users, roles, print-configuration; default `profile` [practice-constants.ts:PRACTICE_TAB_IDS] [practice-constants.ts:PRACTICE_TAB_ID_DEFAULT]
- Name max 120 and info max 600; tax id type values are `E` (EIN) and `S` (SSN) [practice-constants.ts:PRACTICE_NAME_MAX_LENGTH] [practice-constants.ts:PRACTICE_INFO_MAX_LENGTH] [practice-constants.ts:TAX_ID_TYPE_OPTIONS]
- Location NPI length is exactly 10; max tax rate 100; name max 120, description max 400; list page size 10 [location-constants.ts:LOCATION_NPI_LENGTH] [location-constants.ts:MAX_TAX_RATE] [location-constants.ts:LOCATION_NAME_MAX_LENGTH] [location-constants.ts:LOCATION_DESCRIPTION_MAX_LENGTH] [location-constants.ts:LOCATION_ROWS_PER_PAGE]
- `EMPTY_LOCATION_IDENTIFIERS` has eleven keys, all blank strings, so controlled inputs never see `undefined` [location-constants.ts:EMPTY_LOCATION_IDENTIFIERS]
- Location colors are `palette.swatchGrid[1]` followed by `palette.swatchGrid[3]` [location-constants.ts:LOCATION_COLOR_OPTIONS]
- Role page size is 10; picker page size is 200 (the API cap); name max 120, description max 400; role types `clinical` and `staff` [role-constants.ts:ROLE_ROWS_PER_PAGE] [role-constants.ts:ALL_ROLES_PAGE_SIZE] [role-constants.ts:ROLE_NAME_MAX_LENGTH] [role-constants.ts:ROLE_DESCRIPTION_MAX_LENGTH] [role-constants.ts:ROLE_TYPE_OPTIONS]
- Permission codes are `<module>.<action>`; group is `Parent — Section` with `General` as the section fallback [permission-catalog.ts:moduleOf] [permission-catalog.ts:sectionOf]
- Notify rule: turning on any other permission in a section turns its `.notify_` code on; a section with no other permission on cannot keep it on [permission-catalog.ts:applyNotifyRule] [permission-catalog.ts:isNotifyCode]
- User statuses: active positive, pending ("Pending Invitation") warning, inactive/locked/suspended negative; types provider brand, user neutral; user page size 10 [user-constants.ts:USER_STATUS_META] [user-constants.ts:USER_TYPE_META] [user-constants.ts:USER_ROWS_PER_PAGE]
- `roleTone`: clinical roles brand, admin informative, billing warning, otherwise neutral [user-constants.ts:roleTone]
- Credentialing statuses: not-started neutral, in-progress warning, credentialed positive, expired and denied negative [user-constants.ts:CREDENTIALING_STATUS_META]
- Provider notes max 500 [user-constants.ts:PROVIDER_NOTES_MAX_LENGTH]
- Print: page size 10, `MAX_HEADER_LINES` 6, name max 80, description max 160 [print-constants.ts:PRINT_ROWS_PER_PAGE] [print-constants.ts:MAX_HEADER_LINES] [print-constants.ts:PRINT_NAME_MAX_LENGTH] [print-constants.ts:PRINT_DESCRIPTION_MAX_LENGTH]
- Header height range 0.5 to 3 in; footer height range 0.3 to 2 in; preview scale 54 px/in [print-constants.ts:HEADER_HEIGHT_RANGE] [print-constants.ts:FOOTER_HEIGHT_RANGE] [print-constants.ts:PREVIEW_PX_PER_INCH]
- Layouts `logo_text`, `logo_only`, `text_only`; paper `letter`, `a4`, `legal`; margins narrow 0.5, normal 0.75, wide 1 in; `marginInchesOf(null)` returns 0.5 [print-constants.ts:PRINT_LAYOUT_OPTIONS] [print-constants.ts:PAPER_SIZE_LABELS] [print-constants.ts:MARGIN_LABELS] [print-constants.ts:marginInchesOf]
- Header/footer fields print in the fixed option order, not tick order; `footerOf` excludes `pageNumber` from lines and returns `undefined` when no lines and no page number [print-constants.ts:PRACTICE_FIELD_OPTIONS] [print-constants.ts:footerOf]
- Logo/text blocks use a 3-column grid only when layout is `logo_text` and alignments differ; otherwise a stacked column [print-constants.ts:letterheadRowSx] [print-constants.ts:ALIGNMENT_COLUMN]
- Print list filter values: all, each layout, default; sort values: newest, oldest, name [print-constants.ts:PRINT_FILTER_OPTIONS] [print-constants.ts:PRINT_SORT_OPTIONS]

## Side Effects

None. Everything is static data or pure functions [practice-constants.ts:PRACTICE_TABS] [print-constants.ts:footerOf]

## Files

| File | Role |
|---|---|
| practice-constants.ts | Tab ids, profile selects, name/info limits, tax id types |
| location-constants.ts | Location options, limits, colors, blank identifiers |
| role-constants.ts | Role page sizes, labels, limits, type options |
| permission-catalog.ts | Permission code string helpers and notify rule |
| user-constants.ts | User/provider chips, role groups, form vocabularies |
| print-constants.ts | Print configuration vocabularies, samples, ranges, `footerOf` |

## Verification

Run `npm test` from `frontend/`.
