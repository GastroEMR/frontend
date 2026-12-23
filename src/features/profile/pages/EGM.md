# profile/pages

## Overview
The signed-in user's own profile screen.

## Interface
- `ProfilePage` default export [profile-page.tsx].

## Invariants
- Shows the caller's own directory record (`useMyDirectoryRecord`); no record yields an explanatory message [profile-page.tsx:ProfilePage].
- Provider view only when `user.type === 'provider'` and `user.provider` exists; this also picks the edit mutation [profile-page.tsx:isProvider].
- Kiosk PIN button depends on `useKioskAccess()` [profile-page.tsx].

## Side Effects
- Directory reads and `useUpdateProvider`/`useUpdateStaff` writes; success/error snackbars [profile-page.tsx].

## Verification
- Run: `npm test`
