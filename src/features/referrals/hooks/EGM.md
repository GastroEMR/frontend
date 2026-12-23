# hooks

## Overview
Data layer for the Referrals screen. Each hook wraps the generated SDK list and mutation hooks for one of four queues (received fax, received email, sent fax, sent email) as a paged list plus an actions object, and holds the pure helpers (badges, names, filter definitions, toast text) that the queue cards and panes display. `use-referral-toasts.tsx` is a stackable toast region for the page.

## Interface
- [use-paged-list.ts:DateRange], [use-paged-list.ts:NO_RANGE], [use-paged-list.ts:isReversed], [use-paged-list.ts:rangeParams]: the From/To date filter and its conversion to `<prefix>_from` / `<prefix>_to` query params.
- [use-paged-list.ts:listParams]: search text plus the selected quick view's server params.
- [use-paged-list.ts:usePagedList]: re-export of the shared `src/hooks/use-paged-list`.
- [use-referral-faxes.ts:useReferralFaxes], [use-referral-faxes.ts:useFaxActions]: received-fax list and actions (sync, link, OCR read, mark read, reject, forward, download, print).
- [use-referral-faxes.ts:faxBadge], [use-referral-faxes.ts:faxExtract], [use-referral-faxes.ts:faxPatientName], [use-referral-faxes.ts:faxPatientNames], [use-referral-faxes.ts:entryPages], [use-referral-faxes.ts:isDecided], [use-referral-faxes.ts:isStored], [use-referral-faxes.ts:faxName], [use-referral-faxes.ts:faxContentUrl]: display and derivation helpers for a fax and its per-patient entries.
- [use-referral-faxes.ts:FAX_VIEWS], [use-referral-faxes.ts:FAX_STATES], [use-referral-faxes.ts:syncMessage], [use-referral-faxes.ts:FaxExtract], [use-referral-faxes.ts:FaxView]: quick views, status filter, sync toast text and types.
- [use-referral-emails.ts:useReferralEmails], [use-referral-emails.ts:useEmailActions]: received-email list and actions (read OCR, link, mark read, reject, forward, download).
- [use-referral-emails.ts:emailBadge], [use-referral-emails.ts:emailSender], [use-referral-emails.ts:emailPatientNames], [use-referral-emails.ts:emailAttachmentUrl], [use-referral-emails.ts:EMAIL_VIEWS], [use-referral-emails.ts:EMAIL_STATES], [use-referral-emails.ts:EmailView]: email display helpers and filters.
- [use-fax-agent.ts:useFaxAgent]: the Fax Intake Agent design: status, lock and effects per fax, held in memory. Off (`HAS_FAX_AGENT`) unless `VITE_USE_DUMMY_DATA` is 'true'.
- [use-sent-faxes.ts:useSentFaxes], [use-sent-faxes.ts:useSentFaxActions]: sent-fax list and actions (sync outbox, download, print).
- [use-sent-faxes.ts:sentBadge], [use-sent-faxes.ts:KIND_LABEL], [use-sent-faxes.ts:SENT_VIEWS], [use-sent-faxes.ts:statusSyncMessage], [use-sent-faxes.ts:localNumber], [use-sent-faxes.ts:sentContentUrl], [use-sent-faxes.ts:SentView]: sent-fax display helpers and filters.
- [use-sent-emails.ts:useSentEmails], [use-sent-emails.ts:sentEmailBadge], [use-sent-emails.ts:EMAIL_KIND_LABEL], [use-sent-emails.ts:SENT_EMAIL_VIEWS], [use-sent-emails.ts:sentEmailAttachmentUrl], [use-sent-emails.ts:SentEmailView]: sent-email list and helpers.
- [use-referral-toasts.tsx:useReferralToasts]: returns `showSuccess`, `showError` and a `toastRegion` node to render.

## Invariants
- A reversed date range (From after To, by day) produces no params, so it is never sent to the API: [use-paged-list.ts:rangeParams] via [use-paged-list.ts:isReversed].
- Quick views and filters are server-side params, and list params never include an `ordering` key, so default newest-first order is left to the backend: [use-paged-list.ts:listParams], [use-referral-faxes.ts:useReferralFaxes].
- Blank search is omitted; non-blank search is trimmed: [use-paged-list.ts:listParams].
- Every list hook takes an `enabled` flag, so only the visible queue fetches: [use-referral-faxes.ts:useReferralFaxes], [use-referral-emails.ts:useReferralEmails], [use-sent-faxes.ts:useSentFaxes], [use-sent-emails.ts:useSentEmails].
- Page ranges of a fax entry are clamped to 1..page_count, with last >= first: [use-referral-faxes.ts:entryPages].
- Badge precedence for a fax: FAILED, REJECTED, any non-COMPLETED status is "Fetching", and only then patient progress ("N of M done", Converted, Rejected): [use-referral-faxes.ts:faxBadge]. For an email, Rejected wins over partial progress, then Converted, then Forwarded, else New: [use-referral-emails.ts:emailBadge].
- Sent badges only distinguish Failed, Sent, and (fax only) Queued; kind labels are nouns so a failed item never reads "Sent": [use-sent-faxes.ts:sentBadge], [use-sent-faxes.ts:KIND_LABEL], [use-sent-emails.ts:EMAIL_KIND_LABEL].
- A newer toast is placed first in state and drawn at the bottom corner; ids are unique per hook instance: [use-referral-toasts.tsx:useReferralToasts].

## Side Effects
- Network reads through the generated SDK: [use-referral-faxes.ts:useReferralFaxes], [use-referral-emails.ts:useReferralEmails], [use-sent-faxes.ts:useSentFaxes], [use-sent-emails.ts:useSentEmails].
- Mutations that invalidate their queue's list query key on completion: [use-referral-faxes.ts:useFaxActions] (sync, link, OCR, read, reject, forward), [use-referral-emails.ts:useEmailActions] (read, reject, forward, OCR, link), [use-sent-faxes.ts:useSentFaxActions] (outbox sync).
- Sync requests send the browser timezone from `detectTimezone()`: [use-referral-faxes.ts:useFaxActions], [use-sent-faxes.ts:useSentFaxActions].
- Navigation: download actions fetch a signed URL then call `window.location.assign`: [use-referral-faxes.ts:useFaxActions], [use-referral-emails.ts:useEmailActions], [use-sent-faxes.ts:useSentFaxActions].
- Print actions fetch the PDF blob and open the print dialog via `printPdfBlob`: [use-referral-faxes.ts:useFaxActions], [use-sent-faxes.ts:useSentFaxActions].
- DOM: the toast region is portalled to `document.body`: [use-referral-toasts.tsx:useReferralToasts].

## Verification
Run `npm test` from `frontend/`.
