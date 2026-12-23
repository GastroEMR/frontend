# practice-hooks

## Overview
Hooks for Settings > Practice: locations, print configurations (letterheads), practice profiles, the user/provider/staff directory, roles and the permission catalog, plus small helpers (form prefill, print paper style, role options, roles CSV export). Each maps API rows to feature types and bodies from drawer values, and uses server paging with a signature-derived page anchor. See [../EGM.md](../EGM.md).

## Interface
- `usePracticeLocations(query = '', statusFilter: 'all'|'active'|'inactive' = 'all')` returns `{ visibleRows, matchedRows, totalPages, page, rowsPerPage, isLoading, directionFor, handleToggleSort, handlePageChange, handleRowsPerPageChange, handleToggleStatus, handleDelete, handleSave }`; also `useLocationRecord(id)`, `useOtherLocationNames(exceptId)`, `fromApiLocation`, `toApiLocation` [practice-use-locations.ts:usePracticeLocations]
- `useActiveLocationOptions()` returns `{ options, items, byId, isLoading }` [practice-use-location-options.ts:useActiveLocationOptions]
- `usePrintConfigurations(query, filters: PrintFilters)` returns `{ visibleRows, matchedRows, page, totalPages, rowsPerPage, isLoading, handlePageChange, handleRowsPerPageChange, handleDelete, handleDuplicate, handleSetDefault, handleSave, isBusy }`; `useDefaultPrintConfiguration()` returns `{ config, isLoading }`; `EMPTY_PRINT_FILTERS`, `fromApiPrintConfiguration` [practice-use-print-configs.ts:usePrintConfigurations]
- `usePracticeFieldValues(): Record<PracticeFieldKey, string>` [practice-use-print-field-values.ts:usePracticeFieldValues]
- `usePrintPaper(config)` [practice-use-print-paper.ts:usePrintPaper]
- `usePracticeProfiles()` returns `{ profiles, selected, selectedId, setSelectedId, handleSave(draft), isLoading }`; `fromApiPractice`, `toApiPractice` [practice-use-profiles.ts:usePracticeProfiles]
- `usePracticeUsers(query, filters: UserFilters)` returns paging, `visibleRows`, `matchedRows`, selection state (`selectedIds, selectedCount, isPageSelected, isPagePartiallySelected, toggleRowSelection, togglePageSelection, clearSelection, selectedUsers`); also `EMPTY_USER_FILTERS`, `activeFilterCount`, `toggleFilterValue` [practice-use-users.ts:usePracticeUsers]
- Directory mutations `useCreateProvider, useUpdateProvider, useSetUserStatus, useArchiveUser, useResendProviderInvite, useCreateStaff, useUpdateStaff`; reads `useDirectoryRecord(id)`, `useMyDirectoryRecord()`; mappers `fromApiUser, toApiProvider, toApiStaff, loginEmailFrom, identifierNamed` [practice-use-providers.ts:useDirectoryMutation] [practice-use-providers.ts:fromApiUser]
- `usePracticeRoles(query = '')` returns `{ visibleRoles, matchedRows, totalPages, page, rowsPerPage, isLoading, handlePageChange, handleRowsPerPageChange, handleDelete, handleSave(values, id, catalog) }`; `useRole(id)`; `useRolePermissionDraft(role, catalog)`; `seedCodesForType`, `catalogForType`, `NOT_FOR_CLINICAL`, `fromApiRole` [practice-use-roles.ts:usePracticeRoles] [practice-use-roles.ts:useRolePermissionDraft]
- `usePracticeRoleOptions(type)` returns `{ roles, options }`; `useCanToggleAccount()` returns a predicate `(accessRole) => boolean` [practice-use-role-options.ts:usePracticeRoleOptions] [practice-use-role-options.ts:useCanToggleAccount]
- `usePermissionCatalog()` returns `{ catalog, modules, total, isPending }`; `groupIntoModules` [practice-use-permission-catalog.ts:usePermissionCatalog]
- `useExportRoles(showError)` returns `{ exportRoles(search), isExporting }` [practice-use-export-roles.ts:useExportRoles]
- `usePrefillOnOpen(open, editing, isDirty, reset, valuesFrom, emptyValues, onReset?)` [practice-use-prefill.ts:usePrefillOnOpen]

## Invariants
- Locations: ordering only `name` and `status`; `tax_rate` sent as `toFixed(2)` string; text fields trimmed; delete archives; location option pickers list only active locations while `byId` keeps all; both lookups use `page_size` 200 [practice-use-locations.ts:API_ORDERING] [practice-use-locations.ts:toApiLocation] [practice-use-locations.ts:handleDelete] [practice-use-location-options.ts:useActiveLocationOptions] [practice-use-locations.ts:useOtherLocationNames]
- Print configs: `newest` sends no ordering, `oldest` sends `updated_at`, `name` sends `name`; layout `default` maps to `is_default: true`; save/duplicate of a new row resets to page 0; every write awaits list invalidation and rethrows; default config read is `is_default: true, page_size: 1` [practice-use-print-configs.ts:paramsFor] [practice-use-print-configs.ts:handleSave] [practice-use-print-configs.ts:useDefaultPrintConfiguration]
- Print field values fall back per field to `PRACTICE_FIELD_SAMPLES` when the profile line is blank; `licenseNumber` and `providerName` always sample [practice-use-print-field-values.ts:usePracticeFieldValues] [practice-use-print-field-values.ts:linesFor]
- Print paper injects an `@page` style element with `margin: 0` for the mounted lifetime and removes it on cleanup [practice-use-print-paper.ts:usePrintPaper]
- Profiles list is unpaginated; selection is an id, defaulting to the first profile; save is a PATCH against the selected id and no-ops without one [practice-use-profiles.ts:usePracticeProfiles]
- Users: `ordering` maps `name -> last_name`, `role -> access_role`, `lastLoginAt -> last_login`; multi-select filters joined with commas; selection survives paging but `selectedUsers` resolves only the visible page [practice-use-users.ts:API_ORDERING] [practice-use-users.ts:usePracticeUsers]
- Directory writes invalidate users list, users `me` and `auth/me` keys; empty `access_role` sent as `null`; kiosk PIN sent only when kiosk access on; half-filled address, contact, email, identification and license rows are dropped; NPI and DEA are read from Identifications rows [practice-use-providers.ts:useDirectoryMutation] [practice-use-providers.ts:toApiProvider] [practice-use-providers.ts:toApiStaff]
- `fromApiUser` carries two ids: `id` (account uuid) and `profileId`; role defaults to `CLINICAL_ROLES[0]` [practice-use-providers.ts:fromApiUser]
- `useMyDirectoryRecord` returns a record only on status 200; `useDirectoryRecord` disabled without an id [practice-use-providers.ts:useMyDirectoryRecord] [practice-use-providers.ts:useDirectoryRecord]
- Roles: list invalidation on writes; new role codes seeded from type (staff: view codes; clinical: view plus writes in `CLINICAL_MODULES`), edit leaves codes alone; clinical roles exclude `NOT_FOR_CLINICAL`; permission save sends the whole granted list and invalidates roles list, role retrieve and `auth/me` [practice-use-roles.ts:useRoleMutation] [practice-use-roles.ts:seedCodesForType] [practice-use-roles.ts:handleSave] [practice-use-roles.ts:useRolePermissionDraft]
- Role options include the protected role but disable it for non-super-admins (`getSession().is_super_admin`) [practice-use-role-options.ts:usePracticeRoleOptions]
- Permission catalog fetched once (`staleTime` and `gcTime` Infinity) and grouped in a single pass [practice-use-permission-catalog.ts:usePermissionCatalog] [practice-use-permission-catalog.ts:groupIntoModules]
- Roles export sends the trimmed search only when non-empty and downloads `roles-and-permissions.csv` [practice-use-export-roles.ts:useExportRoles]
- Prefill resets once per open and per fresher record, but never over a dirty form after the first load [practice-use-prefill.ts:usePrefillOnOpen]

## Side Effects
- Writes via generated SDK for locations, print configurations (create, update, destroy, default, duplicate), profiles (PATCH), users/providers/staff (create, PATCH, archive, invite), roles (create, PATCH, destroy, permissions PUT) [practice-use-locations.ts:usePracticeLocations] [practice-use-print-configs.ts:usePrintConfigurations] [practice-use-profiles.ts:usePracticeProfiles] [practice-use-providers.ts:useDirectoryMutation] [practice-use-roles.ts:usePracticeRoles]
- Invalidations: locations list, print configurations list, profiles list, users list/me/auth-me, roles list (plus role and auth-me on permission save) [practice-use-locations.ts:useLocationMutation] [practice-use-print-configs.ts:invalidate] [practice-use-profiles.ts:usePracticeProfiles] [practice-use-providers.ts:useDirectoryMutation] [practice-use-roles.ts:useRolePermissionDraft]
- CSV download of roles via `useCsvDownload` calling `settingsPracticeRolesExportList`, errors to page `showError`; no other toasts in this directory [practice-use-export-roles.ts:useExportRoles]
- DOM: `usePrintPaper` appends and removes a `<style>` in `document.head` [practice-use-print-paper.ts:usePrintPaper]

## Files
| file | role |
|---|---|
| practice-use-export-roles.ts | Roles CSV export |
| practice-use-location-options.ts | Active location picker options |
| practice-use-locations.ts | Location list, record, writes, mappers |
| practice-use-permission-catalog.ts | Permission catalog grouping |
| practice-use-prefill.ts | Drawer form prefill helper |
| practice-use-print-configs.ts | Print configuration list and writes |
| practice-use-print-field-values.ts | Letterhead preview field values |
| practice-use-print-paper.ts | Print `@page` style |
| practice-use-profiles.ts | Practice profiles and save |
| practice-use-providers.ts | Directory mutations, reads and mappers |
| practice-use-role-options.ts | Role select options, account toggle guard |
| practice-use-roles.ts | Role list, record, permission draft |
| practice-use-users.ts | User directory list, filters, selection |

## Verification
Run `npm test` from `frontend/`.
