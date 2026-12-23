# practice-components

## Overview

UI for Settings > Practice: five tabs (Profile, Users, Locations, Roles, Print) with their tables, create/edit drawers, read-only detail drawers, loading skeletons, and the zod schemas behind the forms. Tabs own wiring to the data hooks under `../../hooks/practice-hooks/` and the SDK; tables and drawers are presentational and receive callbacks. Servers own uniqueness rules; drawers stay open on a rejected save and place server field errors under inputs. The print letterhead renderer (`PrintSheetPreview`, `LetterheadBand`) is shared with other features.

## Interface

- `PracticeProfileTab({isEditOpen, onCloseEdit})` - profile entity switcher, summary and detail cards, edit drawer [practice-profile-tab.tsx:PracticeProfileTab]
- `PracticeUsersTab({query, filters, creating, onCloseCreate})` - users directory tab with selection, CSV export, provider/staff drawers [practice-users-tab.tsx:PracticeUsersTab]
- `PracticeLocationsTab({query, statusFilter})` - locations list, view drawer, delete confirm, navigates to edit route [practice-locations-tab.tsx:PracticeLocationsTab]
- `PracticeRolesTab({query, isCreateOpen, onCloseCreate})` - roles list, RoleDrawer, delete confirm, navigates to permission editor [practice-roles-tab.tsx:PracticeRolesTab]
- `PracticePrintTab({query, isCreateOpen, onCloseCreate})` - print configuration list with layout/sort selects, drawer, preview, delete [practice-print-tab.tsx:PracticePrintTab]
- `AddProviderDrawer({open, onClose, editing?, onSave(values): Promise<void>, showKioskAccess?})` [add-provider-drawer.tsx:AddProviderDrawer]
- `AddUserDrawer({open, onClose, editing?, onSave(values): Promise<void>, showKioskAccess?})` [add-user-drawer.tsx:AddUserDrawer]
- `EditPracticeProfileDrawer({open, onClose, profile, onSave(draft): Promise<void>})` [edit-practice-profile-drawer.tsx:EditPracticeProfileDrawer]
- `LocationForm({location, existingNames, onSave(draft), onCancel})` - full-page location add/edit form [location-form.tsx:LocationForm]
- `LocationColorField({value, onChange})`, `LocationRepeaterCard({title, columns, rows, onAdd, onRemove, emptyMessage?})`, `LocationFormSkeleton()` [location-color-field.tsx:LocationColorField] [location-repeater-card.tsx:LocationRepeaterCard] [location-form-skeleton.tsx:LocationFormSkeleton]
- `PrintConfigDrawer({open, onClose, editing, onSave, onPreview})` [print-config-drawer.tsx:PrintConfigDrawer]
- `PrintPreviewDialog({config, onClose})` - full-page preview with zoom, sample document choice, Print [print-preview-dialog.tsx:PrintPreviewDialog]
- `PrintSheetPreview({config, document?, children?, asPage?})` [print-sheet-preview.tsx:PrintSheetPreview]
- `PracticePrintHeader({config, logoSrc})` and `LetterheadBand({config, logoSrc, fieldValues})` - real-inch letterhead, reused by other features [practice-print-header.tsx:PracticePrintHeader] [practice-print-header.tsx:LetterheadBand]
- `RoleDrawer({open, onClose, editing?, existingNames, isSeedPending?, onSave})` [role-drawer.tsx:RoleDrawer]
- `RoleModuleRail({modules, activeModule, onSelect, grantedFor, hasMatches})` [role-module-rail.tsx:RoleModuleRail]
- `RolePermissionSection({name, permissions, visible, grantedCount, isExpanded, onToggleExpanded, isGranted, onToggleCode, onSetSection, readOnly?})` [role-permission-section.tsx:RolePermissionSection]
- `RolePageSkeleton()`, `PracticeProfileSkeleton()` [role-page-skeleton.tsx:RolePageSkeleton] [practice-profile-skeleton.tsx:PracticeProfileSkeleton]
- `UserFiltersPanel({filters, onChange, onDone})` [user-filters-panel.tsx:UserFiltersPanel]
- `ViewUserDrawer({user, onClose})`, `ViewLocationDrawer({location, onClose})` [view-user-drawer.tsx:ViewUserDrawer] [view-location-drawer.tsx:ViewLocationDrawer]
- Tables: `PracticeUsersTable`, `PracticeLocationsTable`, `PracticeRolesTable`, `PracticePrintTable` (rows, paging, sort and action callbacks) [practice-users-table.tsx:PracticeUsersTable] [practice-locations-table.tsx:PracticeLocationsTable] [practice-roles-table.tsx:PracticeRolesTable] [practice-print-table.tsx:PracticePrintTable]
- Profile view parts: `PracticeSummaryCard`, `PracticeBasicInformationCard`, `PracticeBillingCard`, `PracticeOfficeHoursList`, `PracticeCard`, `PracticeField`, `PracticeChip` [practice-summary-card.tsx:PracticeSummaryCard] [practice-detail-cards.tsx:PracticeBasicInformationCard] [practice-detail-cards.tsx:PracticeBillingCard] [practice-office-hours-list.tsx:PracticeOfficeHoursList] [practice-view-parts.tsx:PracticeCard] [practice-view-parts.tsx:PracticeField] [practice-view-parts.tsx:PracticeChip]
- Small shared: `KioskAccessSection({control})`, `OwnRoleHint()` [kiosk-access-section.tsx:KioskAccessSection] [own-role-hint.tsx:OwnRoleHint]
- Schemas and types: `buildAddProviderSchema`, `addUserSchema`, `AddProviderFormValues`, `AddUserFormValues`, `KioskFormValues`, `EntryFormValues`, `LicenseFormValues` [user-form-schemas.ts:buildAddProviderSchema] [user-form-schemas.ts:addUserSchema] [user-form-schemas.ts:AddProviderFormValues]
- `buildEditPracticeProfileSchema`, `EditPracticeProfileFormValues`, `AddressFormValues` [edit-practice-profile-schema.ts:buildEditPracticeProfileSchema]
- `buildLocationSchema(existingNames)`, `LocationFormValues` [location-form-schema.ts:buildLocationSchema]
- `buildPrintConfigSchema(existingNames)`, `countHeaderLines`, `parseInches`, `PrintConfigFormValues` [print-config-schema.ts:buildPrintConfigSchema] [print-config-schema.ts:countHeaderLines] [print-config-schema.ts:parseInches]
- `buildRoleSchema(existingNames)`, `RoleFormValues` [role-form-schema.ts:buildRoleSchema]

## Invariants

- Provider requires first name, last name, role, status, and at least one non-blank email (first email is the invite login) [user-form-schemas.ts:buildAddProviderSchema]
- Provider address rows must have Type, City, State, ZIP; paired label/value rows must be both filled or both blank; NPI identification must match `^\d{10}$`; licence number requires taxonomy; licence end date cannot precede start [user-form-schemas.ts:buildAddProviderSchema]
- Kiosk PIN is required when kiosk access is on and no PIN is already set; any entered PIN must match `KIOSK_PIN_RE` [user-form-schemas.ts:checkKioskPin]
- Staff user requires first name, last name, email (`requiredEmail`) and accessRole [user-form-schemas.ts:addUserSchema]
- Provider drawer: self-edit disables the Role select; NPI max length 10 and DEA 9; NPI input numeric; lists open with one blank row; server field `npi`/`dea`/`email` map onto identification/email rows [add-provider-drawer.tsx:IDENTIFICATION_MAX_LENGTH] [add-provider-drawer.tsx:formPathFor] [add-provider-drawer.tsx:valuesFrom]
- User drawer: `status` never sent as `pending` (mapped to `active`); saved `role` is the selected role's label, falling back to existing value; only staff roles offered [add-user-drawer.tsx:valuesFrom] [add-user-drawer.tsx:submit]
- Practice profile: name required (max `PRACTICE_NAME_MAX_LENGTH`), specialty, place of service and tax ID type required; group NPI must pass `npiOk`; taxonomy must pass `taxonomyValid`; tax ID must pass `isSsn`; information max `PRACTICE_INFO_MAX_LENGTH` [edit-practice-profile-schema.ts:buildEditPracticeProfileSchema]
- Both practice addresses are mandatory and validated as a unit (all of line 1, city, state, ZIP or all blank-fails); open days need open and close times with close after open; half-filled ID qualifier rows are flagged [edit-practice-profile-schema.ts:addressSchema] [edit-practice-profile-schema.ts:buildEditPracticeProfileSchema]
- Profile save: billing address resolves to physical address when `billingSameAsPhysical`; incomplete `idQualifiers` rows are dropped; drawer resets to profile only while closed; Save disabled unless dirty [edit-practice-profile-drawer.tsx:submit] [edit-practice-profile-drawer.tsx:EditPracticeProfileDrawer]
- Location requires name (unique case-insensitively among `existingNames`, max length), business unit, status, address line 1, city, state, ZIP [location-form-schema.ts:buildLocationSchema]
- Location optional fields are "correct if present": direct address email pattern, tax rate `^\d+(\.\d{1,2})?$` and <= `MAX_TAX_RATE`, CLIA `^\d{2}[A-Za-z]\d{7}$`, CCN `^\d{6}$`, NPI `npiOk`; contact-number rows paired; cost centre expiry not before effective [location-form-schema.ts:buildLocationSchema]
- Location save defaults: status `active`, taxRate `0`; blank repeater rows are filtered out before `onSave`; Save disabled unless dirty [location-form.tsx:LocationForm]
- Print config: name required (max length), layout/paper/orientation/margin required, header and footer height within `HEADER_HEIGHT_RANGE`/`FOOTER_HEIGHT_RANGE` inches, header text at most `MAX_HEADER_LINES` non-empty lines; text required unless layout is `logo_only` or practice fields ticked; logo required unless layout is `text_only` [print-config-schema.ts:buildPrintConfigSchema]
- Print drawer defaults: layout `logo_text`, paper `letter`, orientation `portrait`, margin `normal`, header height 1.4, footer 0.6; name uniqueness left to server (schema built with empty names) [print-config-drawer.tsx:PrintConfigDrawer]
- Default print config cannot be deleted and cannot be set as default again; Duplicate/Set default disabled while busy [practice-print-table.tsx:PracticePrintTable]
- Preview zoom steps are 50/75/100/125/150/200 and default 100; "First three" shows `SAMPLE_DOCUMENTS.slice(0, 3)`; phones open fit-width [print-preview-dialog.tsx:ZOOM_STEPS] [print-preview-dialog.tsx:PrintPreviewDialog]
- Letterhead ticked practice fields print in catalogue order (`PRACTICE_FIELD_OPTIONS`); first header line is bold and larger; footer band omitted when no footer fields [print-sheet-preview.tsx:PrintSheetPreview] [practice-print-header.tsx:LetterheadBand]
- Role requires name (unique among `existingNames`, max length) and type; description max length; Save blocked while `isSeedPending` on create [role-form-schema.ts:buildRoleSchema] [role-drawer.tsx:RoleDrawer]
- Permission section master switch and pill count over all `permissions`, never the search-filtered `visible`; `readOnly` disables all switches; Notifications codes disabled unless another code in the section is granted [role-permission-section.tsx:RolePermissionSection]
- Users table: own account and Super Admin rows have write actions disabled; row menu depends on status (pending: Resend; locked/suspended: Unlock/Reinstate; active: Deactivate; inactive: Reactivate); edit/toggle permission code is `users.<action>_provider|user` by row type [practice-users-table.tsx:gate] [practice-users-table.tsx:codeFor]
- Table columns hide by breakpoint (users: below md hide lastLoginAt, createdBy; below sm also email, phone, role) [practice-users-table.tsx:HIDDEN_BELOW_MD] [practice-users-table.tsx:HIDDEN_BELOW_SM]
- Protected roles have Edit and Delete disabled; edit gated by `users.edit_role_permissions`, delete by `users.delete_role` [practice-roles-table.tsx:PracticeRolesTable]
- Location Edit/Delete gated by `settings.edit_location`; print Edit/Duplicate/Delete by `settings.manage_print_configurations`, Set default by `settings.set_default_print_configuration` [practice-locations-table.tsx:PracticeLocationsTable] [practice-print-table.tsx:PracticePrintTable]
- No default `ordering` param is sent from these tabs; sort only via explicit column toggles [practice-users-tab.tsx:PracticeUsersTab] [practice-locations-tab.tsx:PracticeLocationsTab]
- Selection survives paging; export writes the whole selection [practice-users-tab.tsx:handleExport]
- Last Login filter is a radio pair (`logged_in` / `never`); other filter groups are checkbox groups; roles are fetched with `ALL_ROLES_PAGE_SIZE` and grouped by role type [user-filters-panel.tsx:UserFiltersPanel]
- View drawers fall back to ids when lookups have not loaded; provider sections render only when `user.provider` exists; empty `appointmentTypeIds` shows "Any appointment type" [view-user-drawer.tsx:ViewUserDrawer]
- Profile fields render an em dash for empty values; office hours list all seven weekdays, closed ones as "Closed" [practice-view-parts.tsx:PracticeField] [practice-office-hours-list.tsx:PracticeOfficeHoursList]
- Profile website link is prefixed with `https://` after stripping any existing scheme [practice-summary-card.tsx:PracticeSummaryCard]

## Side Effects

- Users tab mutations: create/update provider and staff, set status, archive, resend invite via `use-practice-providers` hooks; toasts show API message or `describeApiError` fallback via `showSuccess` [practice-users-tab.tsx:PracticeUsersTab]
- Users tab CSV download `practice-users-<n>.csv` through `downloadCsv`, then success toast [practice-users-tab.tsx:handleExport]
- Users tab fetches the record by id for the edit drawer (`useDirectoryRecord`) [practice-users-tab.tsx:PracticeUsersTab]
- Provider/user drawers read pending images to payload with `readPendingImage` (maxEdge 512) before `onSave`, call `useActiveLocationOptions` and `usePracticeRoleOptions`, and read `getSession()` for self detection [add-provider-drawer.tsx:submit] [add-user-drawer.tsx:submit]
- Drawers map server field errors with `applyServerFieldErrors`; unplaced errors show in the footer via `describeApiError` [add-provider-drawer.tsx:submit] [add-user-drawer.tsx:submit] [role-drawer.tsx:submit] [print-config-drawer.tsx:submit]
- Avatar/signature/logo retrieval URLs via SDK helpers (`getSettingsPracticeUsersAvatarRetrieveUrl`, `getSettingsPracticeProfilesLogoRetrieveUrl`, `getSettingsPracticePrintConfigurationsLogoRetrieveUrl`) [add-provider-drawer.tsx:AddProviderDrawer] [edit-practice-profile-drawer.tsx:EditPracticeProfileDrawer] [print-config-drawer.tsx:PrintConfigDrawer]
- Profile tab: `usePracticeProfiles` load and save; success toast `<name> updated.` [practice-profile-tab.tsx:PracticeProfileTab]
- Locations tab: `usePracticeLocations` toggle status and delete (archive); toasts via `showSuccess`; navigates to `/settings/practice/locations/<id>` on Edit; consumes `location.state.flash` as a toast then `navigate(pathname, {replace: true, state: null})` [practice-locations-tab.tsx:PracticeLocationsTab]
- Roles tab: `usePracticeRoles` delete/save, `usePermissionCatalog`; navigates to `/settings/practice/roles/<id>` for Manage Permissions; toasts on success and error [practice-roles-tab.tsx:PracticeRolesTab]
- Print tab: `usePrintConfigurations` duplicate/set default/delete/save with success/error toasts [practice-print-tab.tsx:run] [practice-print-tab.tsx:PracticePrintTab]
- Print dialog: renders sheets to PDF with `pagesToPdf` and prints through `printPdfBlob` (hidden frame); error toast "Could not prepare the print. Try again." [print-preview-dialog.tsx:print]
- Print sheet and letterhead read the practice profile via `usePracticeFieldValues` (cached query) [print-sheet-preview.tsx:PrintSheetPreview] [practice-print-header.tsx:PracticePrintHeader]
- Filters panel fetches roles with `useSettingsPracticeRolesList` [user-filters-panel.tsx:UserFiltersPanel]
- View user drawer fetches payer names, appointment types and providers only while a provider is shown [view-user-drawer.tsx:ViewUserDrawer]
- Practice summary card loads the logo through `AuthedImage` [practice-summary-card.tsx:PracticeSummaryCard]
- Storage: None

## Files

| File | Role |
|---|---|
| add-provider-drawer.tsx | Provider create/edit drawer with repeaters |
| add-user-drawer.tsx | Staff create/edit drawer |
| edit-practice-profile-drawer.tsx | Practice profile edit drawer |
| edit-practice-profile-schema.ts | Profile zod schema and form types |
| kiosk-access-section.tsx | Kiosk checkbox and PIN field shared by user drawers |
| location-color-field.tsx | Swatch row plus colour picker popover |
| location-form-schema.ts | Location zod schema and form types |
| location-form-skeleton.tsx | Location form loading skeleton |
| location-form.tsx | Location add/edit form |
| location-repeater-card.tsx | Generic add/remove row card |
| own-role-hint.tsx | "Cannot change your own role" hint |
| practice-detail-cards.tsx | Basic Information and Billing view cards |
| practice-locations-table.tsx | Locations DataTable |
| practice-locations-tab.tsx | Locations tab wiring |
| practice-office-hours-list.tsx | Weekly hours read view |
| practice-print-header.tsx | Real-inch letterhead for printing |
| practice-print-table.tsx | Print configurations DataTable |
| practice-print-tab.tsx | Print tab wiring |
| practice-profile-skeleton.tsx | Profile tab loading skeleton |
| practice-profile-tab.tsx | Profile tab with entity switcher |
| practice-roles-table.tsx | Roles DataTable |
| practice-roles-tab.tsx | Roles tab wiring |
| practice-summary-card.tsx | Left-column profile summary |
| practice-users-table.tsx | Users DataTable with selection and gated actions |
| practice-users-tab.tsx | Users tab wiring, export, mutations |
| practice-view-parts.tsx | Card, field and chip primitives |
| print-config-drawer.tsx | Print configuration form with live preview |
| print-config-schema.ts | Print config schema, `parseInches`, `countHeaderLines` |
| print-preview-dialog.tsx | Full-page preview and print |
| print-sheet-preview.tsx | Letterhead renderer over sample document |
| role-drawer.tsx | Role name/type/description drawer |
| role-form-schema.ts | Role zod schema |
| role-module-rail.tsx | Permission module rail/chips |
| role-page-skeleton.tsx | Role editor loading skeleton |
| role-permission-section.tsx | Permission section card with switches |
| user-filters-panel.tsx | Users filter popover content |
| user-form-schemas.ts | Provider and staff zod schemas |
| view-location-drawer.tsx | Read-only location detail |
| view-user-drawer.tsx | Read-only user/provider detail |

## Verification

`npm test` from `frontend/` (colocated Vitest tests: `print-config-schema.test.ts`, `user-form-schemas.test.ts`).
