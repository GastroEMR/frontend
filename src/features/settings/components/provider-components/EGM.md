# provider-components

## Overview

Tab bodies for the signed-in provider's own Settings page: a read-only profile, a read-only working-location viewer, a notification preference matrix, and the patient flag list with its create/edit drawer. Data and mutations live in hooks (`provider-use-patient-flags`, `practice-use-location-options`); the page owns tab state and passes data/callbacks in. [provider-profile-tab.tsx:ProviderProfileTab] [provider-practice-tab.tsx:ProviderPracticeTab] [provider-notification-tab.tsx:ProviderNotificationTab] [provider-patient-flag-tab.tsx:ProviderPatientFlagTab]

## Interface

- `ProviderProfileTab({provider: PracticeUser})` default export; renders null when `provider.provider` is absent. [provider-profile-tab.tsx:ProviderProfileTabProps] [provider-profile-tab.tsx:ProviderProfileTab]
- `ProviderPracticeTab({locationIds, selectedId, onSelect})` default export. [provider-practice-tab.tsx:ProviderPracticeTabProps]
- `ProviderNotificationTab({groups, onToggle(groupId,rowId,channel)})` default export. [provider-notification-tab.tsx:ProviderNotificationTabProps]
- `ProviderPatientFlagTab({isCreateOpen, onCloseCreate})` default export. [provider-patient-flag-tab.tsx:ProviderPatientFlagTabProps]
- `PatientFlagDrawer({open,onClose,editing,existingNames,onSubmit})` default export; `onSubmit(draft): Promise<void>`. [patient-flag-drawer.tsx:PatientFlagDrawerProps]
- Type `PatientFlagDraft = Pick<PatientFlag,'name'|'color'|'description'>`. [patient-flag-drawer.tsx:PatientFlagDraft]

## Invariants

- Flag name trimmed, required, max 60, case-insensitive unique against other flags; description trimmed, max 200; color required. [patient-flag-drawer.tsx:buildSchema] [patient-flag-drawer.tsx:FLAG_NAME_MAX_LENGTH] [patient-flag-drawer.tsx:FLAG_DESCRIPTION_MAX_LENGTH]
- New flag defaults to `palette.swatchGrid[1][1]`; the drawer stays open on a rejected save and shows the API message, closing only on success. [patient-flag-drawer.tsx:DEFAULT_COLOR] [patient-flag-drawer.tsx:submit]
- Flag tab drawer keyed by `editing?.id ?? (isCreateOpen ? 'new' : 'closed')`; duplicate-name list is fetched whole (all other flags) via `useOtherFlagNames(editing?.id)`; Edit/Delete gated by `settings.manage_patient_flags`. [provider-patient-flag-tab.tsx:ProviderPatientFlagTab] [provider-patient-flag-tab.tsx:columns]
- Flag table hides `createdDate` below md and also `updatedDate`/`description` below sm. [provider-patient-flag-tab.tsx:HIDDEN_BELOW_MD] [provider-patient-flag-tab.tsx:HIDDEN_BELOW_SM]
- Notification channels come from `NOTIFICATION_CHANNELS` (push, text, email) and each checkbox has aria-label "Channel - title"; one table per group. [provider-notification-tab.tsx:CHANNEL_LABELS] [provider-notification-tab.tsx:columnsFor]
- Practice tab resolves locations by id (including inactive); selected location falls back to the first; shows only identifiers that have a value; an open-ended cost center shows "ongoing"; empty states "No locations on this provider's record." / "None recorded.". [provider-practice-tab.tsx:ProviderPracticeTab] [provider-practice-tab.tsx:IDENTIFIER_LABELS]
- Profile is read-only; location name falls back to the raw id, colour to `neutral['20']`; signature license end date shows "no expiry" when blank; avatar/signature images load only when `avatarUrl`/`signatureUrl` is set. [provider-profile-tab.tsx:locationName] [provider-profile-tab.tsx:ProviderProfileTab]

## Side Effects

- Network via hooks: `usePatientFlags` (list, paging, sort, submit, delete), `useOtherFlagNames`, `useActiveLocationOptions`. [provider-patient-flag-tab.tsx:usePatientFlags] [provider-patient-flag-tab.tsx:useOtherFlagNames] [provider-practice-tab.tsx:useActiveLocationOptions]
- Authenticated image fetch of avatar and signature through SDK URL builders `getSettingsPracticeUsersAvatarRetrieveUrl` and `getSettingsPracticeUsersSignatureRetrieveUrl`. [provider-profile-tab.tsx:AuthedImage]
- Delete flag runs after a `ConfirmationPopUp` confirm via `handleDelete`; save errors surface through `getApiErrorMessage`. [provider-patient-flag-tab.tsx:handleDelete] [patient-flag-drawer.tsx:getApiErrorMessage]
- Navigation, toasts, downloads: None. [provider-notification-tab.tsx:ProviderNotificationTab]

## Files

| file | role |
|---|---|
| patient-flag-drawer.tsx | Flag create/edit drawer and schema |
| provider-notification-tab.tsx | Notification preference matrix |
| provider-patient-flag-tab.tsx | Flag list, drawer and delete confirm |
| provider-practice-tab.tsx | Read-only working location viewer |
| provider-profile-tab.tsx | Read-only provider profile |

## Verification

`npm test` from frontend/. [provider-profile-tab.tsx:ProviderProfileTab]
