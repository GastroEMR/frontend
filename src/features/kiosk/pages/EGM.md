# kiosk/pages

## Overview
Kiosk screen shown on the lobby tablet.

## Interface
- [kiosk-page.tsx:KioskPage] at `/kiosk`

## Invariants
- Default export; uses useKiosk and schedule kiosk components.

## Side Effects
- Kiosk lock and navigation via `lib/kiosk-lock` and router.

## Verification
- Run: `npm test`
