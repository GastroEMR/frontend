# kiosk/hooks

## Overview
Lobby tablet data hook.

## Interface
- [use-kiosk.ts:useKiosk] returns request, verify, isVerifying, sign, isSigning

## Invariants
- Polls the kiosk queue every 5 s (POLL_MS); sign always sends `signed_via: 'kiosk'` and `esign_agreed: true`.
- request is null when nobody is waiting.

## Side Effects
- Polling GET kiosk queue; POST verify (DOB); POST consent signing.

## Verification
- Run: `npm test`
