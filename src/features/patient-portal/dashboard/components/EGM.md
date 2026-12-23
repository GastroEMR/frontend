# components

## Overview
`PortalCard`, the portal's titled card frame (icon head, optional "More" link, body, optional footer) used by every dashboard panel.

## Interface
- [portal-card.tsx:PortalCardProps] Props: icon, title, moreHref, moreLabel, flush, children, footer.
- [portal-card.tsx:PortalCard] Default export; card frame filling its grid row.

## Invariants
- The "More" link renders only when `moreHref` is given; label defaults to "More" [portal-card.tsx:PortalCard].
- Body padding is removed when `flush`; the footer renders only when provided [portal-card.tsx:PortalCard].
- Card height is 100% of its grid row [portal-card.tsx:PortalCard].

## Side Effects
- The "More" link navigates via React Router [portal-card.tsx:PortalCard].

## Verification
- Run: `npm test` (from frontend/)
