# profile/components

## Overview
Read-only profile cards for provider and staff accounts, plus password and kiosk PIN drawers.

## Interface
Default exports: `ProviderProfile`, `UserProfile`, `ProfileIdentityCard`, `ProfilePersonalCard`, `ProfileLicensesCard`, `ProfileLocationsCard`, `ProfileSignatureCard`, `ProfileLabelledListCard`, `ProfileSection`, `ChangePasswordDrawer({open,onClose})`, `ChangeKioskPinDrawer({open,onClose,onChanged})`.
Named: `Fact`, `FactGrid`, `TaggedRow`, `NoneYet` [profile-parts.tsx].

## Invariants
- `ProviderProfile` expects `user.provider` present; `UserProfile` is for accounts with no provider detail [provider-profile.tsx, user-profile.tsx].
- Kiosk PIN request sends `password` and `new_pin` only, never `confirm_pin` [change-kiosk-pin-drawer.tsx:submit].
- Server field errors are placed on `password`/`new_pin`, otherwise a generic error shows [change-kiosk-pin-drawer.tsx:submit].

## Side Effects
- `ChangePasswordDrawer`: `useAuthPasswordChangeCreate`; on success `clearSession()` and navigate to `/login` with notice [change-password-drawer.tsx].
- `ChangeKioskPinDrawer`: `useAuthKioskPinCreate` [change-kiosk-pin-drawer.tsx].

## Verification
- Run: `npm test`
