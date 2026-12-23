# billing/components/ar-management

Accounts-receivable tab: aging chart plus Patient / Insurance listings. Verify: `npm test`.

## Interface

- [ar-management.tsx:ArManagement] default tab component (props [../billing-tab-props.ts:BillingTabProps]); uses [../../hooks/use-ar.ts:useArSummary, useArList, useArAccount].
- [ar-chart.tsx:ArChart] aging chart; [ar-listing.tsx:ArListing] listing table; [ar-columns.tsx:ageingColumns] bucket columns.
- [ar-management-data.ts:BUCKET_WIDTHS], [ar-management-data.ts:BucketWidth], [ar-management-data.ts:ArRow], [ar-management-data.ts:toArRow], [ar-management-data.ts:totalsRow], [ar-management-data.ts:summaryRows].

## Invariants

- Bucket width is one of `BUCKET_WIDTHS` [ar-management-data.ts:BUCKET_WIDTHS].
- Kind is `'patient' | 'insurance'` [../../hooks/use-ar.ts:ArKind].

## Side Effects

- None directly; reads via hooks.
