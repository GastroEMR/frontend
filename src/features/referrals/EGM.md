# referrals

## Overview
The Referrals feature: an intake desk for received faxes (SRFax) and emails, where each document is read by OCR and its patients are merged into an existing chart or created as new charts, rejected, or forwarded; and an outbox for sent faxes and emails. The root files expose the route and define the screen's own types.

## Interface
- [index.ts:referralsRoutes]: the feature's public export, re-exported from [routes.tsx].
- [routes.tsx:referralsRoutes]: array holding one `/referrals` route whose element is the lazy `ReferralsPage`; spread into the authenticated branch of `App.tsx`.
- [types.ts:ReferralDirection], [types.ts:ReferralChannel], [types.ts:ReferralPriority], [types.ts:RoiState], [types.ts:BadgeTone]: union types for direction, channel, priority, ROI state and badge tone.
- [types.ts:Referral], [types.ts:ReferralDoc], [types.ts:ReferralPatient], [types.ts:ReferralContact], [types.ts:LetterBlock]: the screen's own referral shape (the Process view takes a minimal one of these).
- [types.ts:OcrField], [types.ts:OcrExtract], [types.ts:DirectoryPatient], [types.ts:DocumentType]: OCR extract, patient-directory row and document-type shapes for the Process flow.
- Children: [components/EGM.md], [data/EGM.md], [hooks/EGM.md], [pages/EGM.md].

## Invariants
- The route is lazy-loaded so the page is its own chunk: [routes.tsx:referralsRoutes].
- `OcrExtract.match` is limited to `'exact' | 'none'` and `ReferralChannel` to `'fax' | 'email'`, enforced by the type system: [types.ts:OcrExtract], [types.ts:ReferralChannel].

## Side Effects
None. Importing the index only builds a route element; network and storage effects live in the subdirectories.

## Verification
Run `npm test` from `frontend/`.
