# auth/validation

## Overview
Zod schemas for the auth forms.

## Interface
- `loginSchema`, `forgotPasswordSchema`, `resetPasswordSchema` and types `LoginFormValues`, `ForgotPasswordFormValues`, `ResetPasswordFormValues` [auth-schemas.ts].

## Invariants
- New password: min 8 chars plus capital, lowercase, number, symbol; all missing rules reported in one message [auth-schemas.ts:PASSWORD_RULES, resetPasswordSchema].
- Confirmation must equal the new password, error on `confirmPassword` [auth-schemas.ts:resetPasswordSchema].
- `uid`/`token` are not form fields [auth-schemas.ts:resetPasswordSchema].

## Side Effects
- None

## Verification
- Run: `npm test`
