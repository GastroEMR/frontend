# profile

## Overview
The patient portal's Profile section: a layout page with three child tabs (details, insurance, cards), drawers for editing the record, SDK-backed hooks, pure formatting helpers and zod schemas. This directory root holds the typed Outlet context that lets tabs ask the layout to open drawers.

## Interface
- [profile-outlet-context.ts:ProfileOutletContext] Callbacks the layout passes to tabs: `onEditProfile`, `onEditPolicy(policy)`, `onEditCard(card)`.
- [profile-outlet-context.ts:useProfileOutletContext] Typed `useOutletContext` wrapper.
- Children: [components](./components/EGM.md), [hooks](./hooks/EGM.md), [pages](./pages/EGM.md), [utils](./utils/EGM.md), [validation](./validation/EGM.md)

## Invariants
- Tabs can only read the three callbacks declared in `ProfileOutletContext`. [profile-outlet-context.ts:useProfileOutletContext]

## Side Effects
None

## Verification
- Run `npm test` from frontend/.
