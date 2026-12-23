# auth

## Overview
Authentication feature: session storage, portal routing (patient vs provider), sign-in/OTP/password-reset screens, route guards, and permission hooks.

## Interface
- `authRoutes`, `isAuthenticated`, `getSession`, `setSession`, `clearSession` [index.ts].
- `setSession`, `getSession`, `sessionInitials`, `updateSessionUser`, `clearSession`, `getDeviceToken`, `setDeviceToken`, `isAuthenticated`, `landingFor`, `portalOf`, `PORTAL_HOME`, `SESSION_USER_EVENT`, types `Portal`, `SessionPayload` [auth-storage.ts].
- `PATIENT_AUTH_PREFIX`, `PORTAL_LOGIN`, `useAuthPaths` [auth-paths.ts].
- `describeAuthError(error, fallback)` [auth-error-message.ts].
- `authRoutes` mounts each screen bare and under `/patient` [routes.tsx].

## Invariants
- `getSession` returns null without a refresh token [auth-storage.ts:getSession].
- `portalOf` is `'patient'` only when `user_type` equals `UserTypeEnum.patient` [auth-storage.ts:portalOf].
- `landingFor` ignores `next` unless same-origin path in the same portal; `//` rejected [auth-storage.ts:landingFor].
- Device token survives `clearSession` [auth-storage.ts:clearSession].
- `describeAuthError` prefers DRF body, then envelope message (not bare `HTTP n`), then 429 text, then fallback [auth-error-message.ts].

## Side Effects
- `setSession` clears the query cache and kiosk lock, writes localStorage and tokens [auth-storage.ts:setSession].
- `clearSession` clears tokens, active patient, kiosk lock, query cache [auth-storage.ts:clearSession].
- `updateSessionUser` dispatches `SESSION_USER_EVENT` [auth-storage.ts].
- localStorage keys `dakota_session`, `dakota_device_token` [auth-storage.ts].

## Subdirectories
- [components](./components/EGM.md), [constants](./constants/EGM.md), [hooks](./hooks/EGM.md), [pages](./pages/EGM.md), [validation](./validation/EGM.md)

## Verification
- Run: `npm test`
