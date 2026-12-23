# billing

## Overview
The patient portal's Billing section: statements and payment history with PDF invoices/receipts, and a Collect Payment flow that charges via Stripe. It has no barrel file; pages, hooks, components and utils are imported by path.

## Interface
- Subdirectory `components`: [./components/EGM.md](./components/EGM.md)
- Subdirectory `hooks`: [./hooks/EGM.md](./hooks/EGM.md)
- Subdirectory `pages`: [./pages/EGM.md](./pages/EGM.md)
- Subdirectory `utils`: [./utils/EGM.md](./utils/EGM.md)

## Invariants
- None at this level; see subdirectories.

## Side Effects
- None directly; network, Stripe, navigation and PDF effects live in the subdirectories.

## Verification
- Run: `npm test` (from frontend/)
