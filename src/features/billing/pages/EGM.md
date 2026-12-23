# billing/pages

Route-level pages, each a default export, lazy-loaded by [../routes.tsx]. Verify: `npm test`.

## Interface

- [billing-main-page.tsx:BillingMainPage] tab strip over Claims, Invoice, Remits, AR, Patient Collection, Appeals, Unbilled Encounters, Cancelled Appointments (`/billing`); open tab is `?tab=` and tabs the role cannot read are hidden [billing-main-page.tsx:BillingMainPage].
- [claim-editor-page.tsx:ClaimEditorPage] (`/billing/claims/:uuid`).
- [invoice-new-page.tsx:InvoiceNewPage] (`/billing/invoices/new`).
- [invoice-detail-page.tsx:InvoiceDetailPage] takes `{edit?: boolean}` (`/billing/invoices/:uuid[/edit]`).
- [remit-details-page.tsx:RemitDetailsPage] (`/billing/remits/:uuid`).
- [post-era-page.tsx:PostEraPage] (`/billing/remits/:uuid/claims/:claimUuid/post`).

Pages compose components from [../components/EGM.md] and hooks from [../hooks/EGM.md].

## Invariants

- Each page is a default export so `lazy(() => import(...))` works [../routes.tsx:lazy].
- `edit` defaults to false [invoice-detail-page.tsx:InvoiceDetailPage].

## Side Effects

- None directly; navigation and fetching occur in composed components/hooks.
