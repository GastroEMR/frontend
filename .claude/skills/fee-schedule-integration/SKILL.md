---
name: fee-schedule-integration
description: Wiring the Fee Schedule screen to the API. Use when touching hooks/billing-hooks/**, fee schedule mutations, option lists for its selects, or after regenerating the SDK for billing.
---

# Fee schedule ↔ API integration

Read `api-integration` first. Everything here goes through `src/sdk/settings-billing-fee-schedules.ts`
(`useSettingsBillingFeeSchedulesList / Create / PartialUpdate / Destroy`, `getSettingsBillingFeeSchedulesListQueryKey`)
and `src/sdk/schemas` (`FeeSchedule`, `SettableStatusEnum` — `effective_status` shares its `active/pending/inactive` values with the practice status enum, so there is no separate `EffectiveStatusEnum`). If those are missing, the backend changed: `npm run sdk:gen`. Never hand-edit `src/sdk/`.

## List hook — `hooks/billing-hooks/billing-use-fee-schedules.ts`

- Server-side list via `useMasterServerTable` (`hooks/master-hooks/master-use-table.ts`), same as `master-use-payers-table.ts`:
  `orderingFor` maps the feature's sort keys to API fields (`procedureCode → procedure__code`, `payerName → payer__name`,
  `fromDate → from_date`, `status → effective_status`), `fromApi` maps a row to the feature's `FeeSchedule` type (`id` = `uuid`,
  money strings → numbers, `status` = `effective_status`, `isActive` = `is_active`).
- Filters (`FeeScheduleFilters`) hold **uuids** for providers/payers and `FeeScheduleStatus[]`; they become the
  `provider`, `payer`, `effective_status` query params, comma-joined. Empty group = param omitted.
- Mutations live in the same hook: create / partialUpdate / destroy, each followed by
  `queryClient.invalidateQueries({ queryKey: getSettingsBillingFeeSchedulesListQueryKey() })`. Expose promise-returning
  `handleSubmit(values, id)`, `handleToggleActive(row)`, `handleDelete(id)`; the page shows toasts via `useSnackbar` and
  `describeApiError` (`features/settings/master-api-error.ts`) — the server's overlap/amount messages must reach the user verbatim.
- `toApi` body: `{ procedure, provider, payer, rate, allowed_amount, from_date, end_date, status: isActive ? 1 : 0 }` —
  money is sent as the typed string (the API field is a decimal string), dates as `YYYY-MM-DD`.

## Option hooks — `hooks/billing-hooks/billing-use-fee-schedule-options.ts`

`{ value: uuid, label }` lists from endpoints that already exist — never a hardcoded list:

| select | hook | label |
|---|---|---|
| Procedure Code | `useSettingsMasterCodesList({ code_type: 'CPT', status: 1, page_size: 200 })` | `"45378 — description"` |
| Provider | `useSettingsPracticeUsersList({ type: 'provider', page_size: 200 })` (value = `profile_uuid`) | `full_name` |
| Payer | not listed — the master is Claim.MD's 4,000+ payers: the drawer searches with `usePayerSearch`, the filter with `usePayerMultiPick` (`src/hooks/use-payer-search.ts`) | `name` |

`page_size` 200 is the API maximum (`ponytail:` swap the CPT select for a searchable autocomplete when the master outgrows it).

## Don'ts

- No client-side duplicate/overlap check — the list is paginated, the client can't see all rows; the server validates and its 400 is shown.
- No mock data files for this screen; delete `data/billing-data/*` when the endpoint is wired.
