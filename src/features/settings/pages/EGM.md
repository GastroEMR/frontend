# pages

## Overview

Route-level screens for Settings. Each is a shell that owns the toolbar, one search box and drawer/dialog state, and composes tab components, hooks and SDK calls. Tabs live in the URL, so card rows link straight to a tab and a reload keeps it. Every file default-exports one component.

## Interface

- `SettingsPage` (default) - landing grid at `/settings`; filters `settingsCards` by provider record type and `usePermissionCheck`/`requiredFor`, renders `SettingsCard` [settings-page.tsx:SettingsPage]
- `SettingsReportsPage` (default) - `/settings/reports/:tab`; tabs time-reports, recall-reports, audit-logs, complications; composes `AuditLogPage`, `ComplicationsPage`, `TaskWorkspace only="recalls"`, `TimeReportPage` [settings-reports-page.tsx:SettingsReportsPage]
- `AiAgentsPage` (default) - `/settings/ai-agents/manage`, dummy data only; lists the agents and opens `AiAgentDrawer`, reads `useAiAgents` [ai-agents-page.tsx:AiAgentsPage]
- `AppointmentPage` (default) - `/settings/appointment/:tab`; composes `AppointmentAvailabilityTable`, `AppointmentTypesTab`, `AppointmentStatusTab`, `CancellationPolicyTab`, `AppointmentFiltersPopover` [appointment-page.tsx:AppointmentPage]
- `AppointmentAvailabilityPage` (default) - `/settings/appointment/availability/:providerId/:tab`; composes `AvailabilityDaySlotsTab`, `AvailabilityBlockDaysTab`, reads `useSettingsAvailabilityProvidersSlotsRetrieve` [appointment-availability-page.tsx:AppointmentAvailabilityPage]
- `AuditLogPage` (default, prop `head`) - rendered inside the Reports audit-logs tab; composes `useAuditLog`, `AuditLogTable`, `AuditFiltersPanel`, `ViewAuditEntryDrawer` [audit-log-page.tsx:AuditLogPage]
- `ProviderPage` (default) - `/settings/provider/:tab`; composes `ProviderProfileTab`, `ProviderPracticeTab`, `ProviderPatientFlagTab`, `AddProviderDrawer`, `useMyDirectoryRecord`, `useUpdateProvider` [provider-page.tsx:ProviderPage]
- `PracticePage` (default) - `/settings/practice/:tab`; composes the five practice tabs, `UserFiltersPanel`, `useExportRoles` [practice-page.tsx:PracticePage]
- `PracticeLocationPage` (default) - `/settings/practice/locations/:locationId` (`new` creates); composes `LocationForm`, `useLocationRecord`, `usePracticeLocations` [practice-location-page.tsx:PracticeLocationPage]
- `PracticeRolePage` (default) - role permission editor by `:roleId`; composes `RoleModuleRail`, `RolePermissionSection`, `usePermissionCatalog`, `useRolePermissionDraft` [practice-role-page.tsx:PracticeRolePage]
- `NoteTemplatesPage` (default) - `/settings/documents/note-templates` and `/settings/documents/macros`; composes `NoteTemplatesTable`, `MacrosTable`, `MacroDrawer` [note-templates-page.tsx:NoteTemplatesPage]
- `NoteTemplateBuilderPage` (default) - `:templateId` builder (`?mode=view` read-only); composes `TemplateSectionCatalog`, `TemplateRowList`, `TemplatePreviewDialog` [note-template-builder-page.tsx:NoteTemplateBuilderPage]
- `MasterPage` (default) - `/settings/master/:tab`; composes the master tables and add/view drawers, `UploadDataDrawerMaster`, `useExportEntity`, `useToggleFavorite` [master-page.tsx:MasterPage]

## Invariants

- Unknown or missing tab params fall back to the default: appointment `availability`, provider `profile`, master `icd-10-codes`, availability preference `day-slots`; practice falls back to the first permitted tab [appointment-page.tsx:isAppointmentTabId] [provider-page.tsx:isProviderTabId] [master-page.tsx:isMasterTabId] [appointment-availability-page.tsx:isPreferenceTabId] [practice-page.tsx:PracticePage]
- Reports tabs are `time-reports`, `recall-reports`, `audit-logs`, `complications`; each is shown only if `can(requiredFor('/settings/reports/<tab>'))`; with no permitted tab it redirects to `/settings`, otherwise to the first permitted tab [settings-reports-page.tsx:TABS] [settings-reports-page.tsx:SettingsReportsPage]
- Landing page hides the `provider` card unless `record.type === 'provider'`, filters items by permission, and drops cards left with no items [settings-page.tsx:SettingsPage]
- Switching tabs clears the search text and tab filters (appointment provider filter; practice user filters, location status, open drawers; master entity/status/favorites filters) [appointment-page.tsx:handleTabChange] [practice-page.tsx:handleTabChange] [master-page.tsx:handleTabChange]
- Practice search is debounced 250 ms and trimmed [practice-page.tsx:PracticePage]
- Audit search, filters and entry detail require `settings.search_audit_log`; export requires `settings.export_audit_log`; the Export button is disabled when `totalRows === 0`; user filter loads `page_size: 200`, `ordering: 'last_name'` [audit-log-page.tsx:SEARCH_CODE] [audit-log-page.tsx:AuditLogPage]
- Permission gates used: `settings.edit_practice_profile`, `settings.manage_print_configurations`, `users.export_roles`, `users.add_role`, `settings.add_location`, `users.add_provider`, `users.add_user` (practice); `settings.manage_patient_flags` (provider); `settings.manage_macros`, `settings.edit_note_template` (documents); `users.edit_role_permissions` (role editor) [practice-page.tsx:PracticePage] [provider-page.tsx:ProviderPage] [note-templates-page.tsx:NoteTemplatesPage] [practice-role-page.tsx:RoleEditor]
- Master gates: `settings.import_master_data` (upload), `settings.export_master_data` (export), `settings.edit_icd_codes` (ICD add), `settings.edit_clinical_masters` (procedure, instrument, clinician, pharmacy, recall add), `settings.edit_payer_master` (payer add) [master-page.tsx:MasterPage]
- Master export entities by tab: payer PAYERS, instrument INSTRUMENTS, clinician-directory CLINICIANS, pharmacy PHARMACIES, recall-type RECALL_TYPES; ICD and procedure tabs export ICD_CODES and CPT_CODES [master-page.tsx:EXPORT_ENTITY_BY_TAB] [master-page.tsx:MasterPage]
- Master import status filter values: all, PASS, PARTIAL, FAIL, PROCESSING; status flips send `status: 1` or `0` [master-page.tsx:IMPORT_STATUS_FILTER_OPTIONS] [master-page.tsx:handleToggleStatus]
- Master favorites checkbox shows on every tab except `data-import` [master-page.tsx:MasterPage]
- Import 400 handling: a body with a `status` key is a batch failure shown as a whole (default text "The import was rejected. Nothing was applied."); otherwise only `file` and `entity` field errors are mapped; the drawer stays open by rethrowing [master-page.tsx:handleUploadData]
- Master CPT body drops fee rows with blank `effective_date`, sends blank `facility_fee` as null, and joins non-empty modifiers with commas; a new code sends no `status` [master-page.tsx:toCodeBody]
- Repair saves send the full edited list; a new repair is prepended with id `pending` [master-page.tsx:saveRepairs] [master-page.tsx:handleAddRepair]
- Location page: `locationId === 'new'` creates; an unknown id shows "Location not found" except while loading [practice-location-page.tsx:PracticeLocationPage]
- Availability page shows "Provider not found" when there is no `providerId` or the slots query errors; the query uses `retry: false` and is keyed by provider via `key={providerId}` on each tab [appointment-availability-page.tsx:AppointmentAvailabilityPage]
- Provider page: a staff account (no `provider.provider`) sees an explanatory message and no Edit button; locations default to the first assigned one when the picked id is not assigned; missing record shows "Your account is not in the practice directory" [provider-page.tsx:ProviderPage]
- Role page: Super Admin (`role.isProtected`) is read-only with the note "Super Admin always has every permission and can't be edited."; the editor is keyed by `role.id`, not `updatedAt`; clinical roles get a filtered catalog; progress bar is `grantedCount / totalPermissions * 100` [practice-role-page.tsx:SUPER_ADMIN_READ_ONLY] [practice-role-page.tsx:PracticeRolePage] [practice-role-page.tsx:RoleEditor]
- Role page: search forces sections open; the right summary column shows from `lg` and a bottom bar replaces it below `lg` while dirty [practice-role-page.tsx:RoleEditor]
- Builder: save requires a non-empty name and at least one row whose `inputKind` is not `layout` or `static`; `?mode=view` makes it read-only; unsaved changes are detected by a JSON snapshot of name, type and sections; default type is `visit` and `isActive` defaults to `true` [note-template-builder-page.tsx:save] [note-template-builder-page.tsx:Builder]
- Note templates page: the kind is `macro` when the path starts with `NOTE_TEMPLATE_KIND_PATHS.macro`, else `visit-note`; macro drawer remounts per opening via `macroDrawerRun`; deactivating a template asks confirmation, activating does not [note-templates-page.tsx:NoteTemplatesPage]

## Side Effects

- Navigation: back arrows go to `/settings`; tab changes navigate to `/settings/<area>/<tab>`; provider "Edit Details" goes to `/settings/practice/locations/<id>`; "Add New Location" goes to `/settings/practice/locations/new`; location save navigates to the list with `state.flash`; templates open `/settings/documents/note-templates/<id>` (with `?mode=view` for view); an effect shows the `flash` toast then clears location state [appointment-page.tsx:handleTabChange] [provider-page.tsx:ProviderPage] [practice-page.tsx:PracticePage] [practice-location-page.tsx:PracticeLocationPage] [note-templates-page.tsx:openTemplate]
- Network: master page mutates codes, payers, instruments, clinicians, pharmacies and recall types via SDK hooks, refetches the instrument after repair saves, and invalidates the whole query cache after an import [master-page.tsx:handleUploadData] [master-page.tsx:saveRepairs]
- Network: provider edit sends `updateProvider.mutateAsync({ uuid: provider.profileId, data: toApiProvider(values) })`; audit export calls `settingsAuditLogsExportRetrieve`; role page saves via `useRolePermissionDraft().save`; builder saves via `useNoteTemplateMutations` create or update [provider-page.tsx:ProviderPage] [audit-log-page.tsx:handleExport] [practice-role-page.tsx:handleSave] [note-template-builder-page.tsx:save]
- Download: audit export builds a UTF-8 BOM CSV Blob and downloads it as `audit-log.csv` through an object URL; master and roles exports run through `useExportEntity` and `useExportRoles` [audit-log-page.tsx:handleExport] [master-page.tsx:MasterPage] [practice-page.tsx:PracticePage]
- Storage: reads the session via `getSession()` to compare the edited role with the user's own role, suppressing the toast when it is their own [practice-role-page.tsx:handleSave]
- Browser: builder focuses the name input and scrolls a flagged row into view [note-template-builder-page.tsx:flagName] [note-template-builder-page.tsx:Builder]

## Files

| File | Role |
|---|---|
| settings-page.tsx | Landing grid |
| ai-agents-page.tsx | AI Agents list (design, dummy data only) |
| settings-reports-page.tsx | Reports tab host |
| appointment-page.tsx | Appointment tabs |
| appointment-availability-page.tsx | Per-provider availability tabs |
| audit-log-page.tsx | Audit log |
| provider-page.tsx | Provider settings |
| practice-page.tsx | Practice tabs |
| practice-location-page.tsx | Add/edit location |
| practice-role-page.tsx | Role permission editor |
| note-templates-page.tsx | Note templates and macros |
| note-template-builder-page.tsx | Template builder |
| master-page.tsx | Master lists and mutations |

## Verification

Run `npm test` from `frontend/`.
