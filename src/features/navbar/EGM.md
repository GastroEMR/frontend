# navbar

## Overview
Navigation model (`ALL_NAV`, route permissions), the top bar, and the EHR app shell.

## Interface
- `AppLayout`, `Navbar`, `NAVBAR_HEIGHT`, `ALL_NAV`, type `NavItem` [index.ts].
- `PermissionRequirement`, `NavItem`, `ALL_NAV`, `ROUTE_PERMISSIONS`, `requiredFor(path)` [nav-items.ts].

## Invariants
- Every nav item except Settings has a `permission`; each nav path needs a feature route [nav-items.ts: comments, ALL_NAV].
- `requiredFor` picks the longest matching `ROUTE_PERMISSIONS` prefix, else the nav item's permission [nav-items.ts:requiredFor].
- Client gating is UX only; the API enforces access.

## Side Effects
- None at this level; see subdirectories.

## Subdirectories
- [components](./components/EGM.md), [hooks](./hooks/EGM.md)

## Verification
- Run: `npm test`
