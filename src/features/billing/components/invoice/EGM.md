# billing/components/invoice

Invoice tab, view, create/edit form and print document. Verify: `npm test`.

## Interface

- [invoice.tsx:InvoiceTab] (default, tab), [invoice-view.tsx:InvoiceView], [invoice-form.tsx:InvoicePage], [invoice-form.tsx:InvoiceEditPage], [invoice-form.tsx:PageHead], [invoice-print.tsx:InvoiceDocument], [invoice-print.tsx:InvoicePrint] (default), [move-to-insurance-confirm.tsx:MoveToInsuranceConfirm].
- Schema: [invoice-schema.ts:invoiceSchema], [invoice-schema.ts:newInvoiceSchema], [invoice-schema.ts:invoiceHeadSchema], [invoice-schema.ts:invoiceTotals], [invoice-schema.ts:newInvoice], [invoice-schema.ts:emptyLine], [invoice-schema.ts:fromInvoice], [invoice-schema.ts:fromCancelled], [invoice-schema.ts:fromVisitDraft], [invoice-schema.ts:fromVisitBilling], [invoice-schema.ts:toInvoiceLines], [invoice-schema.ts:toInvoiceCreate], [invoice-schema.ts:toVisitInvoiceCreate], [invoice-schema.ts:toInvoiceUpdate], types [invoice-schema.ts:InvoiceFormValues, InvoiceLineValues].
- Data: [invoice-data.ts:INVOICE_STATUS_LABEL, INVOICE_STATUS_TONE, INVOICE_TYPE_LABEL, INVOICE_TYPE_COLOR, MANUAL_INVOICE_TYPES, AWAITING_EOB, AWAITING_EOB_TONE], [invoice-data.ts:isClosed], [invoice-data.ts:canCollect], [invoice-data.ts:isEditable], [invoice-data.ts:latestPayment], [invoice-data.ts:hasProviderRoles], [invoice-data.ts:providerRows], [invoice-data.ts:insuranceAdjustments], [invoice-data.ts:showsInsuranceBreakdown], [invoice-data.ts:invoiceMoneyRows].
- Styles: [invoice-page-styles.ts:pageGridSx, stepsSx, asideSx, pageHeadSx, pageTitleSx, stepBadgeSx, patientStripSx, avatarDotSx, dueHeroSx, cardSx, sectionHeadSx, infoGridSx, factLabelSx, factValueSx, eventDotSx].

## Invariants

- Collect / edit availability only via [invoice-data.ts:canCollect] and [invoice-data.ts:isEditable]; closed invoices via [invoice-data.ts:isClosed].
- Create/update payloads built only via the `to*` functions in [invoice-schema.ts].
- Several symbols are re-exported through [../../index.ts].

## Side Effects

- Invoice mutations through [../../hooks/use-invoices.ts:useInvoiceActions]; payments refresh billing reads [../../hooks/use-payments.ts:useBillingRefresh].
