---
name: fee-schedule-ui
description: Fee Schedule page, drawer, table and filters rules plus browser verification. Use when changing any components/billing-components/* or pages/billing-fee-schedule-page.tsx.
---

# Fee schedule UI

Source of truth: https://fadel-gastro-ehr.vercel.app/screens/billing-settings.html (its `js/screens/billing-settings.js`).
Read `ui-styling` and `forms` first; palette tokens only, custom components only.

## Page — `pages/billing-fee-schedule-page.tsx`

- Header: back caret + h1 "Fee Schedule", right side **Filters** (badge = active count, `Popover` panel) + **Add New Fee Schedule**.
  No tab strip until Billing has a second list.
- Page owns dialogs/drawers state; list/mutations come from `useFeeSchedules(filters)`; option lists from `useFeeScheduleOptions()`.
- Delete always goes through `ConfirmationPopUp` (`destructive`, label "Delete").

## Table — `fee-schedule-table.tsx` (`DataTable` + `Paginator`)

Columns, in order: Procedure Code (code, description beneath, sortable), Provider, Payer Name (sortable), Rate ($), Allowed Amount ($)
(right-aligned, `formatMoney`, tabular nums), From Date (sortable, `formatDate`), End Date, Status chip (sortable), ⋮ `ActionMenu`
with **View, Edit, Mark Active/Inactive, Delete** (View opens the read-only `view-fee-schedule-drawer.tsx`). Chip tones from `FEE_SCHEDULE_STATUS_META`: active → positive, pending → warning, inactive → negative.

## Drawer — `add-fee-schedule-drawer.tsx` + `fee-schedule-schema.ts`

- `CustomDrawer`, title "Add Fee Schedule" / "Edit Fee Schedule", mounted with `key={editing?.id ?? 'new'}` so defaults reset.
- Field order, two-up rows: Procedure Code · Select Provider / Select Payer · Amount / Allowed Amount / From Date · End Date / Status switch.
  Selects are `RHFSelect` fed `items` from the option hooks; amounts `RHFInput` (string), dates `RHFDatePicker`.
- Zod (`feeScheduleSchema` + `FeeScheduleFormValues`): `procedureId`/`providerId`/`payerId` required uuids; money = `^\d+(\.\d{1,2})?$`, > 0, ≤ 100000;
  allowed ≤ amount; end date strictly after from date. Nothing else — uniqueness/overlap is the server's.
- Dirty form + close → "Discard" confirmation. Submit button text "Save Fee Schedule".

## Filters panel — `fee-schedule-filters-panel.tsx`

Checkbox groups Provider / Status (Payer is a searched many-picks field) from the option hooks + `FEE_SCHEDULE_STATUS_OPTIONS`; "Clear all" disabled at zero; "Done" closes.

## Verify before calling it done

1. `npm run lint`, `npm run test`, `npm run build` (tsc) clean.
2. In Chrome (login via MailHog OTP — see the `dev-browser-login` memory): add a rate with real CPT/provider/payer options → lands on page 1
   with the right chip; overlapping same-triple rate → server message shown; non-overlapping renewal saves; future from-date → Pending;
   edit, Mark Inactive, delete via confirm; each filter narrows the server list; sorting works; reload keeps the data.
