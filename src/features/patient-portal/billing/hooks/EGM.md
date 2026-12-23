# hooks

## Overview
TanStack Query hooks for patient billing: paged statements and payment history, the account summary, a single statement, and the Collect Payment bundle (saved cards, Stripe card setup, card removal, charge).

## Interface
- [use-portal-billing.ts:usePortalStatements] Server-paged statements with page controls.
- [use-portal-billing.ts:usePortalPayments] Server-paged payment history with page controls.
- [use-portal-billing.ts:usePortalAccountSummary] Account totals for the tiles, or null.
- [use-portal-billing.ts:usePortalStatement] One statement by uuid.
- [use-portal-billing.ts:usePortalCollect] Payable cards, `startCardSetup`, `saveCard`, `removeCard`, `removingCard`, and `pay(uuid, data)`.

## Invariants
- Page resets to the first page when the active patient or page size changes [use-portal-billing.ts:usePortalStatements], [use-portal-billing.ts:usePortalPayments].
- No `ordering` param is sent [use-portal-billing.ts:usePortalStatements], [use-portal-billing.ts:usePortalPayments].
- Previous page data is kept while the next loads [use-portal-billing.ts:usePortalStatements].
- Only non-200 responses yield null summary/invoice [use-portal-billing.ts:usePortalAccountSummary], [use-portal-billing.ts:usePortalStatement].
- Only ACTIVE cards are offered [use-portal-billing.ts:usePortalCollect].

## Side Effects
- GET statements, payments, account statement, one statement [use-portal-billing.ts:usePortalStatements], [use-portal-billing.ts:usePortalPayments], [use-portal-billing.ts:usePortalAccountSummary], [use-portal-billing.ts:usePortalStatement].
- GET saved cards; DELETE a card; Stripe card setup/save via `useStripeCard` [use-portal-billing.ts:usePortalCollect].
- POST statement pay [use-portal-billing.ts:usePortalCollect].
- A charge invalidates the statements list, payments list and account statement; a card delete invalidates the cards list [use-portal-billing.ts:usePortalCollect].

## Verification
- Run: `npm test` (from frontend/)
