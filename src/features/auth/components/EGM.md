# auth/components

## Overview
Presentational pieces of the auth screens and the route/permission guards.

## Interface
- `ProtectedRoute({portal})` [protected-route.tsx] - layout route gate.
- `PermissionGate({permission, children})` [permission-gate.tsx].
- `AccessDenied({message?})` [access-denied.tsx].
- `AuthLayout`, `AuthFlash`, `LoginForm`, `ForgotPasswordForm`, `ResetPasswordForm`, `OtpForm`, `CheckEmailPanel`, `BackToSignInLink` (default exports of same-named files).
- `digitsFrom`, `withDigit`, `typedDigit` [otp-digits.ts]; style objects in [auth-layout-styles.ts].

## Invariants
- `ProtectedRoute` requires an explicit `portal`; no session redirects to `PORTAL_LOGIN[portal]?next=...`; a session of the other portal redirects to that portal's `PORTAL_HOME` [protected-route.tsx:ProtectedRoute].
- `PermissionGate` renders the child disabled inside an `inert` span and stops click propagation when the code is not granted [permission-gate.tsx:PermissionGate].
- `CheckEmailPanel` does not echo the email address and disables resend for `RESEND_SECONDS` after each use [check-email-panel.tsx:CheckEmailPanel].

## Side Effects
- `ProtectedRoute` listens for `AUTH_LOST_EVENT`, calls `clearSession`, and navigates to sign-in with a notice [protected-route.tsx:ProtectedRoute].
- `AuthLayout` rotates slides on a `setInterval` of `SLIDE_MS` [auth-layout.tsx:AuthLayout].
- `CheckEmailPanel` runs a 1s countdown timer [check-email-panel.tsx].

## Verification
- Run: `npm test`
