# skeletons

## Purpose
Loading placeholders: a route-level spinner and a card-shaped skeleton.

## Interface
- `RouteFallback()` named; Suspense fallback for lazy pages [route-fallback.tsx:RouteFallback]
- `CardSkeleton({ fields: number })` named; heading rule plus `fields` field-shaped blanks [card-skeleton.tsx:CardSkeleton]

## Invariants
- `RouteFallback` has `aria-label="Loading"` and min height 240 [route-fallback.tsx:RouteFallback]
- `CardSkeleton` renders exactly `fields` label+input blanks [card-skeleton.tsx:CardSkeleton]

## Side Effects
- None

## Test command
npm test
