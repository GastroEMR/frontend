# billing/components/claims/paper-claim

Paper CMS-1500 and UB-04 claim rendering and PDF download. Verify: `npm test`.

## Interface

- [paper-claim-dialog.tsx:PaperClaimDialog] (default) previews/downloads forms.
- [cms1500-sheet.tsx:Cms1500Sheet], [ub04-sheet.tsx:Ub04Sheet], [paper-box.tsx:PaperBox].
- Data: [paper-claim-data.ts:paperFormFor], [paper-claim-data.ts:PAPER_FORM_LABEL], [paper-claim-data.ts:pageLines], [paper-claim-data.ts:CMS1500_LINES_PER_PAGE], [paper-claim-data.ts:UB04_LINES_PER_PAGE], [paper-claim-data.ts:MIN_FIELD_PT], [paper-claim-data.ts:fitFieldFont], [paper-claim-data.ts:ub04Values], [paper-claim-data.ts:addressLine], types [paper-claim-data.ts:PaperAddress, Cms1500Form, Ub04Line, Ub04Provider, Ub04Boxes].
- Styles: [paper-claim-styles.ts:paperPageSx, paperHeaderSx, paperTitleSx, paperGridSx, paperBoxSx, paperLabelSx, paperValueSx, paperLinesSx, paperScrollSx, cms1500PageSx, cms1500ValueSx].
- Assets: `cms1500-form.png`, `ub04-form.png`, `cms1500-fields.json`, `ub04-fields.json` (field positions as page fractions) [cms1500-sheet.tsx], [ub04-sheet.tsx].

## Invariants

- Field positions come from the `*-fields.json` files; text never shrinks below `MIN_FIELD_PT` [paper-claim-data.ts:fitFieldFont].
- Service lines paginate at the per-page constants [paper-claim-data.ts:pageLines].

## Side Effects

- PDF download via `downloadBlob` [paper-claim-dialog.tsx:PaperClaimDialog].
