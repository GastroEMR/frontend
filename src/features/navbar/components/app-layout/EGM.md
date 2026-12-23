# navbar/components/app-layout

## Overview
The authenticated EHR shell: navbar plus permission-gated outlet.

## Interface
- `AppLayout` default export [app-layout.tsx].

## Invariants
- Nav items are shown only if `can(item.permission)`; the current path must satisfy `requiredFor(pathname)`, else redirect to the first other allowed item, or `NoAccessPage` if none [app-layout.tsx:AppLayout].
- `/encounters/visit/:id` renders full screen without navbar [app-layout.tsx: fullScreen].
- Local session is cleared on logout whether or not the server call succeeds [app-layout.tsx:finishLogout].

## Side Effects
- `useMe` refreshes permissions; toast "Your access has been updated." [app-layout.tsx].
- Listens for `ACCESS_DENIED_EVENT` (dialog) [app-layout.tsx].
- Push registration (`usePushRegistration`) and unregister on logout; `useChartAlertsSession`; `useAuthLogoutCreate` with refresh token; `clearSession` then navigate `/login` with notice [app-layout.tsx:handleLogout].

## Verification
- Run: `npm test`
