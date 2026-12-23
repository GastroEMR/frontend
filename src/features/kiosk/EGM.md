# kiosk

## Overview
Lobby kiosk: patient greeting, DOB verification, consent signing, and lock guard.

## Interface
- [routes.tsx:kioskRoutes] (`/kiosk`); [index.ts] exports kioskRoutes, KioskLockGuard
- Children: [./hooks/EGM.md](./hooks/EGM.md), [./pages/EGM.md](./pages/EGM.md), [./components/EGM.md](./components/EGM.md)

## Invariants
- UI pieces for signing live in `../schedule` and are consumed via its barrel.

## Side Effects
- Kiosk API polling and writes.

## Verification
- Run: `npm test`
