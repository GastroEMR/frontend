# kiosk/components

## Overview
Route guard that confines the device to kiosk mode.

## Interface
- [kiosk-lock-guard.tsx:KioskLockGuard] layout route element rendering Outlet

## Invariants
- While a lock is set, any pathname other than the locked path redirects to it (replace).
- Closing overlay is shown only when lock is not `/kiosk`.

## Side Effects
- Subscribes to `lib/kiosk-lock`; redirects.

## Verification
- Run: `npm test`
