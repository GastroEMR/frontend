# auth/pages

## Overview
Route-level screens for sign-in, OTP, password reset, and no-access.

## Interface
- `LoginPage` [login-page.tsx] - `useAuthLoginCreate`.
- `VerifyOtpPage` [verify-otp-page.tsx] - `useAuthLoginVerifyCreate`.
- `ForgotPasswordPage` [forgot-password-page.tsx] - `useAuthPasswordResetCreate`.
- `ResetPasswordPage` [reset-password-page.tsx] - `useAuthPasswordResetCheckRetrieve`, `useAuthPasswordResetConfirmCreate`.
- `NoAccessPage` [no-access-page.tsx].
All default exports.

## Invariants
- `VerifyOtpPage` redirects to login when router state has no email [verify-otp-page.tsx:VerifyOtpPage].
- `LoginPage` redirects an existing session onward unless router state `signIn` is set (KAN-704) [login-page.tsx:LoginPage].
- Post-login destination always via `landingFor(portalOf(user), next)` [login-page.tsx, verify-otp-page.tsx].
- Reset `uid`/`token` come from path params or query string; a link the check reports invalid redirects to sign-in with an error notice [reset-password-page.tsx:ResetPasswordPage].
- Error text via `describeAuthError`, never raw "HTTP n" [login-page.tsx, forgot-password-page.tsx].

## Side Effects
- Login/verify call `setSession`; verify also `setDeviceToken` [verify-otp-page.tsx:onSuccess].
- Login sends `device_token` and `push_fid` with credentials [login-page.tsx:onSubmit].
- Navigation with `notice` router state for toasts [reset-password-page.tsx, login-page.tsx].

## Verification
- Run: `npm test`
