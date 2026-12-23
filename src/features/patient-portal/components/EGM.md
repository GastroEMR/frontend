# components

## Overview
Small shared building blocks for patient-portal screens: a "not built yet" placeholder, a status pill with semantic tones, and the collections-account notice.

## Interface
- [portal-placeholder.tsx:PortalPlaceholderProps] Props: icon, title, description, blockedOn.
- [portal-placeholder.tsx:PortalPlaceholder] Default export; titled dashed panel saying what the screen waits on.
- [portal-tag.tsx:PortalTagTone] Union: positive, negative, warning, info, accent, neutral.
- [portal-tag.tsx:PortalTagProps] Props: label, tone, colors.
- [portal-tag.tsx:PortalTag] Default export; inert coloured status pill.
- [collections-notice.tsx:COLLECTIONS_NOTICE] Patient-facing collections message text.
- [collections-notice.tsx:CollectionsNotice] Default export; alert banner for accounts in collections.

## Invariants
- The placeholder always renders "Not built yet — waiting on <blockedOn>." [portal-placeholder.tsx:PortalPlaceholder].
- Tag defaults to the neutral tone; explicit `colors` override the tone [portal-tag.tsx:PortalTag].
- The collections notice renders nothing unless the profile has `in_collections` [collections-notice.tsx:CollectionsNotice].

## Side Effects
- Reads the patient profile through `usePatientProfile` (a profile query) [collections-notice.tsx:CollectionsNotice].

## Verification
- Run: `npm test` (from frontend/)
