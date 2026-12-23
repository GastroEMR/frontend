# utils

## Overview
Pure helpers for the patient Profile screens. One composes a single-line address from the API's address parts; the other formats insurance copays and drops empty label/value pairs so insurance cards only print facts the practice holds.

## Interface
- [format-address.ts:formatAddress] Returns the address as one line (street, city, state name, zip), or '' for an undefined address.
- [insurance-facts.ts:Fact] Tuple type `[label, value]`; a blank value means the field is not held.
- [insurance-facts.ts:copay] Joins office and specialist copay as "$x / $y" using `formatMoney` with a currency symbol; null/empty amounts are omitted.
- [insurance-facts.ts:present] Filters a `Fact[]` down to pairs whose value is non-blank after trimming.

## Invariants
- Empty address parts are dropped before every join, so no stray commas or double spaces appear. [format-address.ts:formatAddress]
- The state is passed through `stateName`, so a stored abbreviation prints as the full name. [format-address.ts:formatAddress]
- An undefined address yields an empty string. [format-address.ts:formatAddress]
- Copay amounts are formatted with the currency symbol and null/empty values are skipped. [insurance-facts.ts:copay]
- Whitespace-only values are treated as absent. [insurance-facts.ts:present]

## Side Effects
None

## Verification
- Run `npm test` from frontend/.
