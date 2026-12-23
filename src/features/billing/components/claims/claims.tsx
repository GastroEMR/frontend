import { useEffect, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { Box } from '@mui/material';
import {
  ConfirmationPopUp, CustomButton, MaterialSymbol, PillTabs, SortableHeader, type DataTableColumn, type MaterialSymbolName,
} from '../../../../components/common';
import { formatDate, formatMoney } from '../../../../lib/formatters';
import type { ClaimList, ClaimStatusEnum, EligibilityCheckResponse, FormEnum } from '../../../../sdk/schemas';
import { EligibilityResultDialog, useEligibilityCheck, useEligibilityWithProvider } from '../../../patients';
import { palette } from '../../../../theme/palette';
import PermissionGate from '../../../auth/components/permission-gate';
import { useItemGate } from '../../../auth/hooks/use-permissions';
import { useClaimActions, useClaimsTable, type ClaimSortKey } from '../../hooks/use-claims';
import {
  AppointmentTypeCell, CareTypeCell, ClippedText, MenuIcon, PatientCell, RowActions, StatusChip,
} from '../billing-cells';
import {
  applyView, DASH, isFiltered, money, runWrite, statusChips, toBillingPatient, viewFromParams, type BillingFilters,
} from '../billing-format';
import BillingTable, { BillingTableHeader } from '../billing-table';
import type { BillingTabProps } from '../billing-tab-props';
import { BillingFilterButton, BillingSearch, BillingToolbar, BulkButton, type FilterSpec } from '../billing-toolbar';
import {
  APPEALABLE_STATUSES, EOB_STATUSES, chipOfParam, chipParam, CLAIM_BULK, CLAIM_CHIP_STATUSES, CLAIM_STATUS_LABEL, CLAIM_STATUS_TONE,
  PAYER_ORDER_TONE, canCreateSecondary, payerOrderLabel, TRANSFERABLE_STATUSES,
  // CORRECTABLE_STATUSES, isVoidCopy, VOIDABLE_STATUSES, — for the hidden Correct / Void menu items
} from './claims-data';
import VoidClaimConfirm from './void-claim-confirm';
import ClaimEobDialog from './claim-eob-dialog';
import PaperClaimDialog from './paper-claim/paper-claim-dialog';
import { PAPER_FORM_LABEL, paperFormFor } from './paper-claim/paper-claim-data';
import AppealDialog from '../appeals/appeal-dialog';
import TransferToPatientDialog from './transfer-to-patient-dialog';

const CHIPS = statusChips(CLAIM_CHIP_STATUSES);

/** A claim past two weeks without an answer is worth chasing — it gets the warning. */
const AGEING_ALERT_DAYS = 15;

/** The confirm a row or bulk verb waits on. */
type Pending =
  | { kind: 'submit'; claims: ClaimList[] }
  | { kind: 'correct' | 'reopen'; claim: ClaimList }
  | { kind: 'void'; claim: ClaimList };

/** The paper claims on screen: one row's form, or the ticked Ready claims each on its own (bulk). */
interface PaperRun {
  claims: ClaimList[];
  /** The form the biller picked; omitted → each claim on the form its kind takes. */
  form?: FormEnum;
  /** The ticked claims as one PDF. Printing or saving it changes nothing: a claim's status moves only when it is submitted. */
  bulk?: boolean;
}

const PAPER_FORMS: FormEnum[] = ['cms1500', 'ub04'];

/** The row's one verb follows its status: fix it, correct it, appeal it, or open it. */
function primaryAction(status: ClaimStatusEnum): { label: string; icon: MaterialSymbolName; verb: 'open' | 'fix' | 'correct' | 'appeal' } {
  // Fix Errors opens the claim already in Edit, so the biller lands on the form, not the read-only view.
  if (status === 'scrub_error') return { label: 'Fix Errors', icon: 'warning', verb: 'fix' };
  // A clearing-house rejection is still editable: fix it and send it again under the same PCN
  // (not the menu's Correct, which starts a corrected claim).
  if (status === 'ch_rejected') return { label: 'Fix Errors', icon: 'warning', verb: 'fix' };
  if (status === 'rejected') return { label: 'Correct', icon: 'edit', verb: 'correct' };
  if (status === 'denied') return { label: 'Appeal', icon: 'assignment', verb: 'appeal' };
  // The menu's own View Claim, so the kebab does not list it twice.
  return { label: 'View Claim', icon: 'visibility', verb: 'open' };
}

function AgeingCell({ days }: { days: number }) {
  const late = days >= AGEING_ALERT_DAYS;
  return (
    <Box component="span" sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5, ...(late && { color: palette.warning['70'], fontWeight: 500 }) }}>
      {days}d
      {late && <MaterialSymbol name="warning" size={16} />}
    </Box>
  );
}

const total = (claims: ClaimList[]) => claims.reduce((sum, claim) => sum + Number(claim.total_charge), 0);

/**
 * Claims — one queue, every row the same claim at a different stage. The chips
 * stop at the clearing house's answer; later statuses still show under All.
 * Only the chips with a batch verb get checkboxes. CH Accepted has none:
 * Claim.MD forwards an accepted claim to the payer by itself.
 */
export default function Claims({ actionsEl, success, error }: BillingTabProps) {
  const [params, setParams] = useSearchParams();
  // Search, funnel, page and size start from the URL (a refresh, or Back from a claim, lands on the same view).
  const [initial] = useState(() => viewFromParams(params));
  const [search, setSearch] = useState(initial.search);
  const [filters, setFilters] = useState<BillingFilters>(initial.filters);
  // Ticked rows by uuid, kept whole so a confirm can total rows ticked on other pages.
  const [picked, setPicked] = useState<Record<string, ClaimList>>({});
  // The status tab lives in `?status=`, so a refresh, a bookmark or a shared link lands on it.
  const chip = chipOfParam(params.get('status'));
  const navigate = useNavigate();
  const location = useLocation();
  // The claim page's Back returns to this list as it is now: status tab, search, filters and page.
  const openClaim = (uuid: string, edit?: boolean) => navigate(`/billing/claims/${uuid}`, { state: { backTo: `${location.pathname}${location.search}`, edit } });
  // `?claim=<uuid>` (a superbill's claim link) opens that claim's page.
  const linked = params.get('claim');
  useEffect(() => { if (linked) navigate(`/billing/claims/${linked}`, { replace: true }); }, [linked, navigate]);
  const [pending, setPending] = useState<Pending | null>(null);
  const [paper, setPaper] = useState<PaperRun | null>(null);
  const [transferring, setTransferring] = useState<string | null>(null);
  const [appealing, setAppealing] = useState<string | null>(null);
  const table = useClaimsTable(chip, search, filters, { page: initial.page, size: initial.size });
  const { page: currentPage, rowsPerPage } = table.paging;
  // Keep the URL as the list is: written only when it differs, so it never loops with the router.
  useEffect(() => {
    const next = applyView(params, { search, filters, page: currentPage, size: rowsPerPage });
    if (next.toString() !== params.toString()) setParams(next, { replace: true });
  }, [params, search, filters, currentPage, rowsPerPage, setParams]);
  // A page that no longer exists (the list got shorter since the link was made) starts again from the first.
  const { isError, paging } = table;
  useEffect(() => { if (isError && paging.page > 0) paging.onPageChange(null, 0); }, [isError, paging]);
  const actions = useClaimActions();
  const [eligibilityResult, setEligibilityResult] = useState<EligibilityCheckResponse | null>(null);
  const eligibility = useEligibilityWithProvider({ run: useEligibilityCheck(), onResult: setEligibilityResult, onError: error });
  const gate = useItemGate();
  const [eobFor, setEobFor] = useState<ClaimList | null>(null);
  /** A cell held to its column's width, so its text ends in "…" rather than widening the table. */
  const clipped = { maxWidth: 0 };
  const bulk = CLAIM_BULK[chip];

  const filterSpecs: FilterSpec[] = [
    { key: 'payer', label: 'Payer', options: 'payers' },
    { key: 'practice', label: 'Location', options: ['Clinic', 'ASC'] },
    // A chip already names one status; the funnel's statuses apply under All.
    ...(chip === 'all' ? [{ key: 'status', label: 'Status', options: Object.keys(CLAIM_STATUS_TONE) }] : []),
  ];

  const sortable = (label: string, key: ClaimSortKey) => (
    <SortableHeader label={label} direction={table.directionFor(key)} onToggle={() => table.toggleSort(key)} />
  );

  const run = (write: () => Promise<string>) => runWrite(write, success, error);

  const scrubTicked = () => run(async () => {
    const { data } = await actions.scrub.mutateAsync({ data: { claims: Object.keys(picked) } });
    setPicked({});
    return data.message;
  });

  const confirmPending = async () => {
    if (!pending) return;
    const done = await run(async () => {
      if (pending.kind === 'submit') {
        const { data } = await actions.submit.mutateAsync({
          data: { claims: pending.claims.map((claim) => claim.uuid), channel: 'edi' },
        });
        setPicked({});
        return data.message;
      }
      if (pending.kind === 'reopen') {
        await actions.reopen.mutateAsync({ uuid: pending.claim.uuid });
        // Same claim, now New: open it to fix the warnings.
        openClaim(pending.claim.uuid);
        return `${pending.claim.claim_number ?? 'The claim'} reopened. Fix the warnings, then Save & Scrub and submit it again.`;
      }
      if (pending.kind === 'void') return ''; // VoidClaimConfirm runs its own write
      const { data } = await actions.correct.mutateAsync({
        uuid: pending.claim.uuid,
        data: { frequency_code: '7' },
      });
      // The new claim is the one to work on next.
      openClaim(data.uuid);
      return `${data.claim_number ?? 'New claim'} created to correct ${pending.claim.claim_number ?? 'the claim'}.`;
    });
    if (done) setPending(null);
  };

  const createSecondary = (claim: ClaimList) => run(async () => {
    const { data } = await actions.secondary.mutateAsync({ uuid: claim.uuid });
    openClaim(data.uuid);
    return `Secondary claim ${data.claim_number ?? ''} created.`;
  });

  /** The patient's secondary policy, asked of the payer for the claim's date of service (or answered from the policy on
   * file), for the claim's visit with its provider. TODO(sdk:gen): `ClaimList.appointment` is typed here until then. */
  const checkSecondaryEligibility = (claim: ClaimList) => eligibility.check({
    patient: claim.patient.uuid, coverage_order: 'SECONDARY', date: claim.service_date,
    appointment: (claim as { appointment?: string | null }).appointment ?? undefined,
  });

  const openAppeal = (claim: ClaimList) => setAppealing(claim.uuid);

  const sync = () => run(async () => (await actions.sync.mutateAsync()).data.message);

  const columns: DataTableColumn<ClaimList>[] = [
    { id: 'originalClaimDate', label: sortable('Original Claim Date', 'created_at'), width: 170, render: (r) => formatDate(r.created_at) },
    { id: 'patient', label: 'Patient Name', width: 200, render: (r) => <PatientCell patient={toBillingPatient(r.patient)} onOpen={() => openClaim(r.uuid)} /> },
    { id: 'careType', label: 'Care Type', width: 130, render: (r) => <CareTypeCell careType={r.care_type} /> },
    // ~15 characters show before "…"; the whole value is on hover.
    { id: 'type', label: 'App. Type', width: 170, cellSx: clipped, render: (r) => (r.appointment_type ? <AppointmentTypeCell type={r.appointment_type} /> : DASH) },
    { id: 'id', label: sortable('Claim ID', 'claim_number'), width: 120, render: (r) => r.claim_number ?? DASH },
    { id: 'dos', label: sortable('DOS', 'service_date'), width: 110, render: (r) => formatDate(r.service_date) },
    { id: 'location', label: 'Location', width: 90, render: (r) => r.practice },
    { id: 'payer', label: 'Payer', width: 150, cellSx: clipped, render: (r) => <ClippedText text={r.payer_name || DASH} /> },
    {
      // Whether this claim bills the patient's primary or secondary insurance.
      id: 'payerOrder', label: 'Primary / Secondary', width: 150,
      render: (r) => <StatusChip label={payerOrderLabel(r)} tones={PAYER_ORDER_TONE} />,
    },
    { id: 'charge', label: sortable('Total Charge ($)', 'total_charge'), width: 160, render: (r) => money(r.total_charge) },
    { id: 'updated', label: sortable('Updated Date', 'updated_at'), width: 140, render: (r) => formatDate(r.updated_at) },
    { id: 'age', label: 'Claim Ageing', width: 110, render: (r) => <AgeingCell days={r.claim_ageing_days} /> },
    // Pinned beside Actions: a claim's status stays in view however far the table scrolls.
    { id: 'status', label: sortable('Status', 'status'), width: 150, pinned: true, render: (r) => <StatusChip label={CLAIM_STATUS_LABEL[r.status]} tones={CLAIM_STATUS_TONE} /> },
    {
      id: 'actions', label: 'Actions', width: 90, align: 'right',
      render: (r) => {
        const action = primaryAction(r.status);
        // Correct and Void are hidden from the kebab menu for now; uncomment these with the menu items below.
        // const correctable = CORRECTABLE_STATUSES.includes(r.status) && !isVoidCopy(r);
        // Only a claim the payer has on file can be voided (not CH Rejected / Rejected), and never a void itself.
        // const voidable = VOIDABLE_STATUSES.includes(r.status) && !isVoidCopy(r);
        return (
          <RowActions
            label={action.label}
            icon={action.icon}
            onClick={() => (action.verb === 'correct' ? setPending({ kind: 'correct', claim: r })
              : action.verb === 'appeal' ? openAppeal(r) : openClaim(r.uuid, action.verb === 'fix'))}
            menu={[
              { label: 'View Claim', icon: <MenuIcon name="visibility" />, onClick: () => openClaim(r.uuid) },
              gate({
                // Once the payer's ERA (or a keyed-in EOB) has come back for it.
                label: 'Show EOB', icon: <MenuIcon name="description" />, disabled: !EOB_STATUSES.includes(r.status),
                onClick: () => setEobFor(r),
              }, ['billing.view_claims', 'billing.view_remits']),
              { label: 'Submit', icon: <MenuIcon name="send" />, disabled: r.status !== 'ready', onClick: () => setPending({ kind: 'submit', claims: [r] }) },
              // { label: 'Correct', icon: <MenuIcon name="edit" />, disabled: !correctable, onClick: () => setPending({ kind: 'correct', claim: r }) },
              gate({
                // Claim.MD warned about the latest send of a CH Accepted claim: fix it and send it again under the same PCN.
                label: 'Edit and resubmit', icon: <MenuIcon name="edit" />,
                disabled: r.status !== 'ch_accepted' || !r.has_clearinghouse_warnings,
                onClick: () => setPending({ kind: 'reopen', claim: r }),
              }, ['billing.resubmit_claim']),
              // { label: 'Void', icon: <MenuIcon name="cancel" />, disabled: !voidable, onClick: () => setPending({ kind: 'void', claim: r }) },
              {
                label: 'Create secondary claim', icon: <MenuIcon name="layers" />,
                disabled: !canCreateSecondary(r) || actions.secondary.isPending,
                onClick: () => void createSecondary(r),
              },
              gate({
                label: 'Check secondary eligibility', icon: <MenuIcon name="check_circle" />,
                disabled: eligibility.isBusy,
                onClick: () => void checkSecondaryEligibility(r),
              }, ['billing.generate_claim', 'patients.check_eligibility', 'schedule.run_eligibility_check']),
              { label: 'Appeal', icon: <MenuIcon name="assignment" />, disabled: !APPEALABLE_STATUSES.includes(r.status) && r.status !== 'appeal_1', onClick: () => openAppeal(r) },
              gate({
                label: 'Transfer to patient', icon: <MenuIcon name="person" />,
                disabled: !TRANSFERABLE_STATUSES.includes(r.status),
                onClick: () => setTransferring(r.uuid),
              }, 'billing.post_remit'),
              ...PAPER_FORMS.map((form) => gate({
                label: PAPER_FORM_LABEL[form], icon: <MenuIcon name="description" />, onClick: () => setPaper({ claims: [r], form }),
              }, 'billing.generate_paper_claim')),
            ]}
          />
        );
      },
    },
  ];

  /** A chip names one status, so the funnel's Status answer goes with the switch. */
  const changeChip = (next: string) => {
    setParams((prev) => {
      const nextParams = new URLSearchParams(prev);
      if (next === 'all') nextParams.delete('status'); else nextParams.set('status', chipParam(next));
      return nextParams;
    }, { replace: true });
    setPicked({});
    setFilters((current) => Object.fromEntries(Object.entries(current).filter(([key]) => key !== 'status')));
  };

  const tickedRows = Object.values(picked);
  const onTick = (keys: string[]) => {
    const onPage = new Map(table.rows.map((row) => [row.uuid, row]));
    setPicked(Object.fromEntries(keys.flatMap((key) => {
      const row = picked[key] ?? onPage.get(key);
      return row ? [[key, row]] : [];
    })));
  };

  const confirm = pending && (pending.kind === 'submit'
    ? {
        title: 'Submit to Clearing House?',
        message: `Send ${pending.claims.length} claim(s) totalling ${formatMoney(total(pending.claims), { symbol: true })} to Claim.MD?`,
        label: 'Submit',
        destructive: false,
      }
    : pending.kind === 'correct'
      ? {
          title: 'Correct Claim?',
          message: `Create a corrected copy of ${pending.claim.claim_number ?? 'this claim'} to edit and resubmit? This claim moves to Corrected Claim.`,
          label: 'Correct',
          destructive: false,
        }
      : pending.kind === 'reopen'
        ? {
            title: 'Edit and resubmit?',
            message: `${pending.claim.claim_number ?? 'This claim'} may already be with the payer. Editing and sending it again can create a duplicate. The claim moves to New.`,
            label: 'Edit and resubmit',
            destructive: false,
          }
        : null);

  return (
    <>
      <BillingToolbar el={actionsEl}>
        <BillingSearch onSearch={setSearch} initialValue={initial.search} placeholder="Search claim or patient" />
        <CustomButton variant="outline" loading={actions.sync.isPending} onClick={() => void sync()}>Sync</CustomButton>
        {chip === 'Ready to Submit' && PAPER_FORMS.map((form) => (
          <PermissionGate key={form} permission="billing.generate_paper_claim">
            <CustomButton variant="outline" disabled={!tickedRows.length} onClick={() => setPaper({ claims: tickedRows, form, bulk: true })}>
              {`Generate ${PAPER_FORM_LABEL[form]}${tickedRows.length ? ` (${tickedRows.length})` : ''}`}
            </CustomButton>
          </PermissionGate>
        ))}
        {bulk && (
          // New's batch verb is the scrub (billing.scrub_claim); Ready's is the submit (billing.submit_claim).
          <PermissionGate permission={chip === 'New' ? 'billing.scrub_claim' : 'billing.submit_claim'}>
            <BulkButton
              label={bulk}
              count={tickedRows.length}
              loading={actions.scrub.isPending}
              onClick={() => (chip === 'New' ? void scrubTicked() : setPending({ kind: 'submit', claims: tickedRows }))}
            />
          </PermissionGate>
        )}
        <BillingFilterButton specs={filterSpecs} value={filters} onChange={setFilters} />
      </BillingToolbar>
      <BillingTable<ClaimList>
        key={chip}
        ariaLabel="Claims"
        columns={columns}
        rows={table.rows}
        getRowKey={(r) => r.uuid}
        selection={bulk ? { selected: Object.keys(picked), onChange: onTick } : undefined}
        // The columns' widths added up (with the tick box), so none is squeezed under the sticky Actions column.
        minWidth={1990}
        header={<BillingTableHeader left={<PillTabs value={chip} options={CHIPS} onChange={changeChip} ariaLabel="Claim status" variant="segmented" />} />}
        searched={search.trim() !== ''}
        filtered={isFiltered(filters)}
        paging={table.paging}
        loading={table.isLoading}
        error={table.isError}
      />
      {eobFor && (
        <ClaimEobDialog claimUuid={eobFor.uuid} claimNumber={eobFor.claim_number ?? ''} patientName={eobFor.patient.name} onClose={() => setEobFor(null)} />
      )}
      {transferring && <TransferToPatientDialog uuid={transferring} onClose={() => setTransferring(null)} success={success} />}
      {appealing && <AppealDialog claimUuid={appealing} onClose={() => setAppealing(null)} success={success} error={error} />}
      {paper && (
        <PaperClaimDialog
          claims={paper.claims.map((claim) => ({ uuid: claim.uuid, form: paper.form ?? paperFormFor(claim.kind) }))}
          title={paper.bulk
            ? `Paper Claims${paper.form ? ` — ${PAPER_FORM_LABEL[paper.form]}` : ''} (${paper.claims.length})`
            : `${PAPER_FORM_LABEL[paper.form ?? paperFormFor(paper.claims[0].kind)]} — ${paper.claims[0].claim_number ?? 'New claim'}`}
          fileName={paper.bulk
            ? `paper-claims-${paper.form ? `${paper.form}-` : ''}${paper.claims.length}`
            : `${paper.claims[0].claim_number ?? 'claim'}-${paper.form ?? paperFormFor(paper.claims[0].kind)}`}
          onClose={() => setPaper(null)}
        />
      )}
      <EligibilityResultDialog
        open={eligibility.isPending || eligibilityResult !== null}
        check={eligibilityResult}
        onClose={() => setEligibilityResult(null)}
      />
      {eligibility.providerDialog}
      {pending?.kind === 'void' && (
        <VoidClaimConfirm
          claim={pending.claim}
          onClose={() => setPending(null)}
          onVoided={(created) => {
            setPending(null);
            success(`${created.claim_number ?? 'Void claim'} created to void ${pending.claim.claim_number ?? 'the claim'}. Submit it to send the void to the payer.`);
            openClaim(created.uuid);
          }}
        />
      )}
      {confirm && (
        <ConfirmationPopUp
          open
          title={confirm.title}
          message={confirm.message}
          confirmLabel={confirm.label}
          destructive={confirm.destructive}
          loading={actions.submit.isPending || actions.correct.isPending || actions.reopen.isPending}
          onConfirm={() => void confirmPending()}
          onClose={() => setPending(null)}
        />
      )}
    </>
  );
}
