# components

## Overview
UI for the patient Profile section: the three tab bodies (profile details, insurance, cards), the write drawers (edit profile, add/edit insurance, change password), and shared building blocks (drawer frame, field pairs, collapsible form sections, masked value, skeletons, tab links).

## Interface
- [profile-tabs.tsx:ProfileTabs] NavLink row for Profile Details, Insurance Details and Card Details.
- [profile-details-tab.tsx:ProfileDetailsTab] Identity band, demographics, optional guarantor and emergency contact; photo save via profile update.
- [insurance-details-tab.tsx:InsuranceDetailsTab] One card per policy with set-primary, remove (confirmed) and edit actions.
- [card-details-tab.tsx:CardDetailsTab] Table of saved cards with edit, set default, activate/deactivate and confirmed remove.
- [add-insurance-dialog.tsx:AddInsuranceDialog] Add or edit insurance drawer; `policy` prop selects edit.
- [edit-profile-dialog.tsx:EditProfileDialog] Edit Profile drawer (photo, contact, address, emergency contact).
- [change-password-dialog.tsx:ChangePasswordDialog] Change Password drawer; signs the user out on success.
- [portal-form-drawer.tsx:PortalFormDrawer] Drawer frame with a form, optional error banner and Cancel/Submit footer.
- [drawer-field.tsx:DrawerField] Label over a form control, with a required mark.
- [form-section.tsx:FormSection] Collapsible titled card for a form subject.
- [form-section.tsx:SectionGrid] Auto-fill grid for fields inside a section.
- [form-section.tsx:SectionTone] Tone union: brand, info, warning.
- [profile-field.tsx:ProfileField] Read-only label/value pair, side by side or stacked.
- [masked-value.tsx:MaskedValue] Masked text with a show/hide toggle.
- [profile-skeletons.tsx:ProfileDetailsSkeleton] Loading placeholder for the details tab.
- [profile-skeletons.tsx:InsuranceSkeleton] Loading placeholder for the insurance tab.
- [profile-skeletons.tsx:CardTableSkeleton] Loading placeholder for the cards tab.

## Invariants
- Tab links use `end` only on the first tab, so Profile Details is not active on the other routes. [profile-tabs.tsx:ProfileTabs]
- `ProfileField` shows an em dash for a falsy value. [profile-field.tsx:ProfileField]
- `MaskedValue` renders an em dash with no toggle when `revealed` is empty, and starts masked on every mount. [masked-value.tsx:MaskedValue]
- Card and policy removal require a confirmation dialog before the mutation runs. [card-details-tab.tsx:CardDetailsTab] [insurance-details-tab.tsx:InsuranceDetailsTab]
- "Set as default" is omitted for the default card and for inactive cards. [card-details-tab.tsx:CardDetailsTab]
- "Set As Primary" is hidden on the primary policy. [insurance-details-tab.tsx:PolicyCard]
- Essential insurance facts (type, name, member ID, group ID, effective dates) always show; other facts show only when non-blank. [insurance-details-tab.tsx:PolicyCard]
- Subscriber details are hidden for a SELF policy, replaced by a sentence. [insurance-details-tab.tsx:PolicyCard]
- Insurance form payloads send null for blank dates and `payer_uuid`, clear `other_payer_*` unless Other is chosen, clear `relationship_other` unless relationship is OTHER, and clear subscriber address when SELF or same-address. [add-insurance-dialog.tsx:AddInsuranceDialog]
- Choosing an insurance type clears the insurer unless Other is selected. [add-insurance-dialog.tsx:AddInsuranceDialog]
- Edit Profile omits `emergency_contact` when all its fields are blank, and defaults country to "United States". [edit-profile-dialog.tsx:EditProfileDialog]
- Images are read via `readPendingImage` at submit; a failure calls `onError` and aborts the save. [edit-profile-dialog.tsx:EditProfileDialog] [add-insurance-dialog.tsx:AddInsuranceDialog]
- `confirm_password` is never sent. [change-password-dialog.tsx:ChangePasswordDialog]
- Form sections stay mounted when collapsed. [form-section.tsx:FormSection]
- The drawer form is `noValidate`; the error banner renders only when `error` is set. [portal-form-drawer.tsx:PortalFormDrawer]
- Closing a drawer via its close handler resets the form. [edit-profile-dialog.tsx:EditProfileDialog] [add-insurance-dialog.tsx:AddInsuranceDialog] [change-password-dialog.tsx:ChangePasswordDialog]

## Side Effects
- Reads profile, insurances and cards queries. [profile-details-tab.tsx:ProfileDetailsTab] [insurance-details-tab.tsx:InsuranceDetailsTab] [card-details-tab.tsx:CardDetailsTab]
- Profile PATCH from the photo button. [profile-details-tab.tsx:ProfileDetailsTab]
- Card PATCH and delete with toasts (marked inactive/default/active, deleted, errors). [card-details-tab.tsx:CardDetailsTab]
- Insurance PATCH (set primary) and delete with toasts. [insurance-details-tab.tsx:InsuranceDetailsTab]
- Insurance create/PATCH and payer search requests; closes the drawer and calls `onSaved`/`onError`. [add-insurance-dialog.tsx:AddInsuranceDialog]
- Profile PATCH, then closes and calls `onSaved`/`onError`. [edit-profile-dialog.tsx:EditProfileDialog]
- Password change request; on success `clearSession()` and navigate (replace) to the patient login with a notice in state. [change-password-dialog.tsx:ChangePasswordDialog]
- Fetches avatar and insurance card images via SDK URLs. [edit-profile-dialog.tsx:EditProfileDialog] [add-insurance-dialog.tsx:AddInsuranceDialog] [insurance-details-tab.tsx:PolicyCard]

## Verification
- Run `npm test` from frontend/.
