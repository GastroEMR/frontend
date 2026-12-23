# utils

## Overview
Builds the dashboard's greeting sentence from counts of upcoming appointments, forms to complete and unread notifications.

## Interface
- [dashboard-greeting.ts:WELCOME_FALLBACK] Line shown when nothing is outstanding.
- [dashboard-greeting.ts:plural] Returns the noun, pluralised unless count is 1.
- [dashboard-greeting.ts:GreetingCounts] Shape: appointments, forms, unread.
- [dashboard-greeting.ts:greetingSummary] "You have A, B and C." sentence, or the fallback.

## Invariants
- Zero-count items are omitted; with none left the fallback is returned [dashboard-greeting.ts:greetingSummary].
- Items are comma-joined with the last joined by "and", no Oxford comma [dashboard-greeting.ts:greetingSummary].
- Nouns pluralise except for exactly 1 [dashboard-greeting.ts:plural].

## Side Effects
- None

## Verification
- Run: `npm test` (from frontend/)
