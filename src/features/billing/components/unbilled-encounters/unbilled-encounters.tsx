import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Box } from '@mui/material';
import { type DataTableColumn } from '../../../../components/common';
import type { ActionMenuItem } from '../../../../components/common/action-menu';
import { formatTime } from '../../../../lib/formatters';
import type { EligibilityCheckResponse, UnbilledRow } from '../../../../sdk/schemas';
import { useItemGate } from '../../../auth/hooks/use-permissions';
import { EligibilityResultDialog, useEligibilityWithProvider } from '../../../patients';
import { EligibilityShield } from '../../../schedule';
import { PLACE_OF_SERVICE_OPTIONS } from '../../../settings/constants/practice-constants/practice-constants';
import { useProviderOptions } from '../../hooks/use-billing-lookups';
import { useUnbilled, useVisitEligibility } from '../../hooks/use-unbilled';
import {
  AppointmentTypeCell, BillingActionMenu, CareTypeCell, ClippedText, DateCell, MenuIcon, PatientCell, ProviderCell, StatusChip,
} from '../billing-cells';
// money, numericCellSx — with the Self Pay Bill Amount column (commented out below)
import { applyView, DASH, isFiltered, toBillingPatient, viewFromParams, type BillingFilters } from '../billing-format';
import BillingTable from '../billing-table';
import type { BillingTabProps } from '../billing-tab-props';
import { BillingFilterButton, BillingSearch, BillingToolbar, type FilterSpec } from '../billing-toolbar';
// deskStatus — with the Self Pay Status column (commented out below)
import { billsSecondary, codingTooltip, encounterPath, generateClaimLabel, posLabel } from './unbilled-encounters-data';

/** "Office (11)" → key 11, the code the API filters on. */
const POS_OPTIONS = PLACE_OF_SERVICE_OPTIONS.map((option) => ({
  key: /\((\d{2})\)$/.exec(option.value)?.[1] ?? option.value,
  value: option.label,
}));

const KIND_OPTIONS = [
  { key: 'procedure', value: 'Procedure' },
  { key: 'visit', value: 'Office visit' },
];

// With the Self Pay Status column (commented out below):
// const DESK_TONE = { Paid: 'success', Unpaid: 'caution' } as const;

/**
 * The "Primary Insurance Type" cell, from the chart's Insurance Info: the primary insurance's payer type —
 * updated as soon as insurance is added there — or its name when the chart gives no type; Self Pay when
 * the chart has no insurance.
 */
const NETWORK_LABEL = { in: 'In Network', out: 'Out of Network' } as const;
const NETWORK_TONE = { 'In Network': 'success', 'Out of Network': 'caution' } as const;

const coverageLabel = (row: Pick<UnbilledRow, 'coverage' | 'payer_type' | 'payer_name' | 'claim_policy_order'>) => {
  const label = row.coverage === 'insurance' || row.payer_name ? row.payer_type || row.payer_name || 'Insurance' : 'Self Pay';
  // The primary expired: the cell names the secondary insurance the claim goes to.
  return billsSecondary(row) ? `${label} (Secondary)` : label;
};

/**
 * Unbilled Encounters — finished visits not yet billed, insured and self-pay in
 * one table. The Primary Insurance Type column says where the bill goes; an insured
 * row's menu offers Generate Claim and Generate Invoice, a self-pay row's only the
 * invoice. Generate Invoice opens the invoice to review and edit before anything is
 * billed. Codes are fixed on the encounter, so a row with missing codes cannot be
 * billed here — the tooltip says why and View Encounter goes to fix it. One visit at a
 * time: no ticking, no batch claims.
 */
export default function UnbilledEncounters({ actionsEl, error }: BillingTabProps) {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  // Search, funnel, page and size start from the URL (a refresh, or Back from a row's claim / invoice / encounter, lands on the same view).
  const [initial] = useState(() => viewFromParams(params));
  const [search, setSearch] = useState(initial.search);
  const [filters, setFilters] = useState<BillingFilters>(initial.filters);
  const unbilled = useUnbilled(search, filters, { page: initial.page, size: initial.size });
  const { paging, isError } = unbilled;
  // Keep the URL as the list is: written only when it differs, so it never loops with the router.
  useEffect(() => {
    const next = applyView(params, { search, filters, page: paging.page, size: paging.rowsPerPage });
    if (next.toString() !== params.toString()) setParams(next, { replace: true });
  }, [params, search, filters, paging.page, paging.rowsPerPage, setParams]);
  // A page that no longer exists (rows were billed since the link was made) starts again from the first.
  useEffect(() => { if (isError && paging.page > 0) paging.onPageChange(null, 0); }, [isError, paging]);
  const providers = useProviderOptions();
  const gate = useItemGate();
  const [eligibilityResult, setEligibilityResult] = useState<EligibilityCheckResponse | null>(null);
  // Checked for this visit with its provider; refused (no valid NPI, not approved in Claim.MD): Change Provider.
  const eligibility = useEligibilityWithProvider({ run: useVisitEligibility(), onResult: setEligibilityResult, onError: error });

  /** The visit's policy asked of the payer (or answered from the policy on file); the answer opens and the shield updates. */
  const checkEligibility = (row: UnbilledRow) => eligibility.check({ patient: row.patient.uuid, appointment: row.appointment });

  const specs: FilterSpec[] = [
    { key: 'payer', label: 'Payer', options: 'payers' as const },
    { key: 'provider', label: 'Provider', options: providers.options },
    { key: 'pos', label: 'Place of service', options: POS_OPTIONS },
    { key: 'kind', label: 'Visit', options: KIND_OPTIONS },
  ];

  /** One visit → Create Claim: the claim is reviewed and coded there, and made only on its Save. */
  const generateClaim = (row: UnbilledRow) => navigate(`/billing/claims/new?appointment=${row.appointment}`);

  /** One visit → its invoice, reviewed and edited first: nothing is billed until the review is saved. */
  const generateInvoice = (row: UnbilledRow) => navigate(`/billing/invoices/new?appointment=${row.appointment}`);

  const actionsColumn: DataTableColumn<UnbilledRow> = {
    id: 'actions', label: 'Actions', width: 90, align: 'right',
    render: (r) => {
      const insured = r.coverage === 'insurance';
      const blocked = !r.coding_complete;
      const tooltip = blocked ? codingTooltip(r.coding_missing) : undefined;
      const menu: ActionMenuItem[] = [
        // Insurance only: a self-pay visit has no claim. Out of network is never claimed either — the patient is
        // invoiced and sends the CMS-1500 / UB-04 themselves (the API refuses it too, `OUT_OF_NETWORK`).
        insured && !r.out_of_network && gate({ label: generateClaimLabel(r), icon: <MenuIcon name="add" />, onClick: () => generateClaim(r), disabled: blocked || unbilled.create.isPending, tooltip }, 'billing.generate_claim'),
        { label: 'Generate Invoice', icon: <MenuIcon name="payments" />, onClick: () => generateInvoice(r), disabled: blocked, tooltip },
        { label: 'View Encounter', icon: <MenuIcon name="visibility" />, onClick: () => navigate(encounterPath(r)) },
        // Insurance only: a self-pay visit has no policy to check.
        insured && gate({
          label: 'Check eligibility', icon: <MenuIcon name="check_circle" />, disabled: eligibility.isBusy,
          onClick: () => void checkEligibility(r),
        }, ['billing.generate_claim', 'patients.check_eligibility', 'schedule.run_eligibility_check']),
      ].filter((item): item is ActionMenuItem => Boolean(item));
      return (
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end' }}>
          <BillingActionMenu items={menu} />
        </Box>
      );
    },
  };

  const columns: DataTableColumn<UnbilledRow>[] = [
    { id: 'dos', label: 'Date of Service', width: 130, render: (r) => <DateCell date={r.service_date} time={formatTime(r.start_datetime)} /> },
    { id: 'patient', label: 'Patient Name', width: 220, render: (r) => <PatientCell patient={toBillingPatient(r.patient)} /> },
    { id: 'mrn', label: 'MRN', width: 120, cellSx: { maxWidth: 0 }, render: (r) => <ClippedText text={r.patient.mrn || DASH} /> },
    { id: 'coverage', label: 'Primary Insurance Type', width: 190, cellSx: { maxWidth: 0 }, render: (r) => <ClippedText text={coverageLabel(r)} /> },
    // From the visit's eligibility answer; Out of Network → Generate Invoice makes an Out of Network invoice.
    { id: 'network', label: 'Network', width: 150, render: (r) => (r.network ? <StatusChip label={NETWORK_LABEL[r.network]} tones={NETWORK_TONE} /> : DASH) },
    // Self pay has no payer to check, so no shield.
    { id: 'eligibility', label: 'Eligibility', width: 100, render: (r) => (r.coverage === 'insurance' ? <EligibilityShield status={r.eligibility_status} checkedAt={r.eligibility_checked_at} /> : DASH) },
    { id: 'provider', label: 'Rendering Provider', width: 180, render: (r) => <ProviderCell provider={r.provider} /> },
    { id: 'pos', label: 'Place of Service', width: 220, cellSx: { maxWidth: 0 }, render: (r) => <ClippedText text={posLabel(r.place_of_service ?? '') || DASH} /> },
    { id: 'careType', label: 'Care Type', width: 130, render: (r) => <CareTypeCell careType={r.care_type} /> },
    { id: 'type', label: 'Appointment Type', width: 220, render: (r) => (r.appointment_type ? <AppointmentTypeCell type={r.appointment_type} /> : DASH) },
    // Hidden for now (requested): Bill Amount and Status. Uncomment (and the imports above) to bring them back.
    // { id: 'amount', label: 'Bill Amount ($)', width: 130, align: 'right', cellSx: numericCellSx, render: (r) => money(r.bill_amount) },
    // { id: 'status', label: 'Status', width: 110, render: (r) => <StatusChip label={deskStatus(r)} tones={DESK_TONE} /> },
    actionsColumn,
  ];

  return (
    <>
      <BillingToolbar el={actionsEl}>
        <BillingSearch onSearch={setSearch} initialValue={initial.search} placeholder="Search patient or MRN" />
        <BillingFilterButton specs={specs} value={filters} onChange={setFilters} />
      </BillingToolbar>
      <BillingTable<UnbilledRow>
        ariaLabel="Unbilled encounters"
        columns={columns}
        rows={unbilled.rows}
        getRowKey={(r) => r.appointment}
        minWidth={1580}
        searched={search.trim() !== ''}
        filtered={isFiltered(filters)}
        paging={unbilled.paging}
        loading={unbilled.isLoading}
        error={unbilled.isError}
      />
      <EligibilityResultDialog
        open={eligibility.isPending || eligibilityResult !== null}
        check={eligibilityResult}
        onClose={() => setEligibilityResult(null)}
      />
      {eligibility.providerDialog}
    </>
  );
}
