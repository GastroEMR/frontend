# pages

## Overview
The single Referrals page: a Document In / Document Out tab pair, a Fax / Email channel per direction, and the matching queue plus detail pane for each of the four live queues. It owns search, date range, quick-view and selection state, remembers the view in sessionStorage, and hosts the Process-document overlay, the Create Document Out drawer and the toast region.

## Interface
- [referrals-page.tsx:default]: `ReferralsPage`, lazy-loaded by [../routes.tsx:referralsRoutes].
- [referrals-page-styles.ts:pageSx], [referrals-page-styles.ts:pageHeadSx], [referrals-page-styles.ts:shellSx], [referrals-page-styles.ts:colsSx]: layout styles (page column, header band, card shell, rail + record grid).
- Composes the components documented in [../components/EGM.md] and hooks in [../hooks/EGM.md].

## Invariants
- Only the active queue's list query is enabled (`liveFax`, `liveSent`, `liveEmail`, `liveSentEmail` flags derive from direction and channel): [referrals-page.tsx:ReferralsPage].
- Direction, per-direction channel and per-direction selected id persist in sessionStorage under `referrals-view`, and read/write failures are swallowed: [referrals-page.tsx:savedView], [referrals-page.tsx:ReferralsPage].
- Search input is debounced 300 ms; changing channel or direction clears the query, and changing channel also clears that direction's selection: [referrals-page.tsx:ReferralsPage].
- The selected received fax/email falls back to the last opened record when it is no longer in the current list page: [referrals-page.tsx:ReferralsPage].
- The Create button shows only for Document Out; Sync Fax only for received faxes; Sync Outbox only for sent faxes: [referrals-page.tsx:ReferralsPage].
- The page sends no `ordering` param; it passes only hook-built params: [referrals-page.tsx:ReferralsPage].
- At 1440px and below the info column collapses to the narrower two-column grid, and below `sm` the panes stack: [referrals-page-styles.ts:colsSx].

## Side Effects
- Selecting an unread fax or email calls mark-read (practice-wide) and toasts on failure: [referrals-page.tsx:select].
- Sync Fax / Sync Outbox call the sync mutations and toast the result or error: [referrals-page.tsx:syncFaxes], [referrals-page.tsx:syncSentStatuses].
- Process finish and drawer send toast success; the drawer's `onSent` switches to Document Out, the sent channel, resets that list's view to All and selects the new item: [referrals-page.tsx:ReferralsPage].
- Reads and writes `sessionStorage`: [referrals-page.tsx:savedView], [referrals-page.tsx:ReferralsPage].
- Renders the toast portal: [referrals-page.tsx:ReferralsPage].

## Verification
Run `npm test` from `frontend/`.
