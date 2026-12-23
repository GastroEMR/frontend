# pages

## Overview
The Profile layout route. It renders the tab bar, per-tab action buttons and an Outlet for the tab bodies, and owns every drawer and the snackbar, opening them via Outlet context.

## Interface
- [patient-profile-page.tsx:PatientProfilePage] Default export layout page; passes `ProfileOutletContext` to child routes.

## Invariants
- The visible buttons depend on the tab from the third path segment: Add Insurance on insurance, Add Card on cards, Change Password and Edit Profile on details (default). [patient-profile-page.tsx:PatientProfilePage]
- Edit Profile is disabled until the profile has loaded, and the edit drawer mounts only when `profile` exists. [patient-profile-page.tsx:PatientProfilePage]
- Only one drawer is open at a time (single `drawer` state); Add Insurance clears `editingPolicy`. [patient-profile-page.tsx:PatientProfilePage]
- Insurance and card edit dialogs are keyed on the record uuid so they rebuild per record. [patient-profile-page.tsx:PatientProfilePage]
- Card edit failures with field-level errors are not toasted; other failures are. [patient-profile-page.tsx:PatientProfilePage]
- The h1 "Profile" is visually hidden. [patient-profile-page.tsx:PatientProfilePage]

## Side Effects
- Reads the profile query and creates Stripe setup/save and card-edit mutations. [patient-profile-page.tsx:PatientProfilePage]
- Success toasts: card updated, card added, insurance added/updated, profile updated; errors via `showError`. [patient-profile-page.tsx:PatientProfilePage]
- Card edit PATCH on save, closing the drawer on success. [patient-profile-page.tsx:PatientProfilePage]

## Verification
- Run `npm test` from frontend/.
