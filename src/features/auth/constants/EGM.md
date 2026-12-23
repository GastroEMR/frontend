# auth/constants

## Overview
Static copy and timing values for the auth screens.

## Interface
- `CLINIC_NAME`, `LOGO_SRC`, `SLIDES`, `PATIENT_SLIDES`, `SLIDE_MS` (6000), `RESEND_SECONDS` (30), `OTP_LENGTH` (6) [auth-constants.ts].

## Invariants
- `OTP_LENGTH` must match the backend's code length [auth-constants.ts:OTP_LENGTH].
- `LOGO_SRC` is a root-relative URL served from `public/` [auth-constants.ts:LOGO_SRC].

## Side Effects
- None

## Verification
- Run: `npm test`
