import { useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { PillTabs, type DataTableColumn } from '../../../../components/common';
import { formatDate } from '../../../../lib/formatters';
import type { Appeal, AppealStatusEnum, ClaimList } from '../../../../sdk/schemas';
import { useItemGate } from '../../../auth/hooks/use-permissions';
import { useAppealsTable } from '../../hooks/use-appeals';
import { useClaimsTable } from '../../hooks/use-claims';
import { ClippedText, DateCell, MenuIcon, PatientCell, RowActions, StatusChip } from '../billing-cells';
import { DASH, money, numericCellSx, toBillingPatient } from '../billing-format';
import BillingTable, { BillingTableHeader } from '../billing-table';
import type { BillingTabProps } from '../billing-tab-props';
import { BillingSearch, BillingToolbar } from '../billing-toolbar';
import { CLAIM_STATUS_LABEL, CLAIM_STATUS_TONE } from '../claims/claims-data';
import AppealDialog from './appeal-dialog';
import { APPEAL_CHIPS, APPEAL_STATUS_LABEL, APPEAL_STATUS_TONE, appealChipOf } from './appeals-data';

/** The payer-rejected worklist rides the claims list, by the claim statuses' labels. */
const PAYER_REJECTED = { status: ['Rejected', 'Denied'] };

/**
 * Denials & Appeals — what the payer turned away (Payer Rejected: rejected and denied claims, each one Appeal
 * away) and every appeal written for one, by status. An appeal opens in its dialog: the letter, the evidence,
 * the PDF packet, Mark as Mailed and Withdraw.
 */
export default function Appeals({ actionsEl, success, error }: BillingTabProps) {
  // The sub tab lives in `?status=`, so Back from a claim (or a refresh) lands on it again.
  const [params, setParams] = useSearchParams();
  const chip = appealChipOf(params.get('status'));
  const setChip = (next: string) => setParams((prev) => {
    const nextParams = new URLSearchParams(prev);
    nextParams.set('status', next);
    return nextParams;
  }, { replace: true });
  const [search, setSearch] = useState('');
  const [open, setOpen] = useState<string | null>(null);
  const navigate = useNavigate();
  const location = useLocation();
  const gate = useItemGate();
  const rejected = chip === 'payer_rejected';
  const statuses: AppealStatusEnum[] = rejected || chip === 'all' ? [] : [chip];
  const claims = useClaimsTable('all', rejected ? search : '', PAYER_REJECTED);
  const appeals = useAppealsTable(statuses, rejected ? '' : search);
  // The claim page's Back returns here, on the same sub tab (its fallback is the Claims tab).
  const openClaim = (uuid: string) => navigate(`/billing/claims/${uuid}`, { state: { backTo: `${location.pathname}${location.search}` } });

  const header = (
    <BillingTableHeader left={<PillTabs value={chip} options={[...APPEAL_CHIPS]} onChange={setChip} ariaLabel="Appeals view" variant="segmented" />} />
  );

  const claimColumns: DataTableColumn<ClaimList>[] = [
    { id: 'dos', label: 'DOS', width: 110, render: (r) => formatDate(r.service_date) },
    { id: 'patient', label: 'Patient Name', width: 220, render: (r) => <PatientCell patient={toBillingPatient(r.patient)} onOpen={() => openClaim(r.uuid)} /> },
    { id: 'id', label: 'Claim ID', width: 120, render: (r) => r.claim_number ?? DASH },
    { id: 'payer', label: 'Payer', width: 180, cellSx: { maxWidth: 0 }, render: (r) => <ClippedText text={r.payer_name || DASH} /> },
    { id: 'charge', label: 'Total Charge ($)', width: 150, align: 'right', cellSx: numericCellSx, render: (r) => money(r.total_charge) },
    { id: 'updated', label: 'Updated Date', width: 130, render: (r) => formatDate(r.updated_at) },
    { id: 'status', label: 'Status', width: 120, render: (r) => <StatusChip label={CLAIM_STATUS_LABEL[r.status]} tones={CLAIM_STATUS_TONE} /> },
    {
      id: 'actions', label: 'Actions', width: 90, align: 'right',
      render: (r) => (
        <RowActions
          label="Appeal"
          icon="assignment"
          onClick={() => setOpen(r.uuid)}
          menu={[
            { label: 'View Claim', icon: <MenuIcon name="visibility" />, onClick: () => openClaim(r.uuid) },
            gate({ label: 'Appeal', icon: <MenuIcon name="assignment" />, onClick: () => setOpen(r.uuid) }, 'billing.create_appeal'),
          ]}
        />
      ),
    },
  ];

  const appealColumns: DataTableColumn<Appeal>[] = [
    { id: 'created', label: 'Drafted', width: 130, render: (r) => <DateCell date={r.created_at} /> },
    { id: 'patient', label: 'Patient Name', width: 200, cellSx: { maxWidth: 0 }, render: (r) => <ClippedText text={r.claim.patient_name} /> },
    { id: 'id', label: 'Claim ID', width: 120, render: (r) => r.claim.claim_number ?? DASH },
    { id: 'payer', label: 'Payer', width: 180, cellSx: { maxWidth: 0 }, render: (r) => <ClippedText text={r.claim.payer_name || DASH} /> },
    { id: 'dos', label: 'DOS', width: 110, render: (r) => formatDate(r.claim.service_date) },
    { id: 'charge', label: 'Billed ($)', width: 120, align: 'right', cellSx: numericCellSx, render: (r) => money(r.claim.total_charge) },
    { id: 'evidence', label: 'Evidence', width: 100, align: 'right', cellSx: numericCellSx, render: (r) => r.evidence.length },
    { id: 'mailed', label: 'Mailed', width: 120, render: (r) => (r.mailed_at ? formatDate(r.mailed_at) : DASH) },
    { id: 'status', label: 'Status', width: 120, render: (r) => <StatusChip label={APPEAL_STATUS_LABEL[r.status]} tones={APPEAL_STATUS_TONE} /> },
    {
      id: 'actions', label: 'Actions', width: 90, align: 'right',
      render: (r) => (
        <RowActions
          label={r.status === 'draft' ? 'Continue' : 'View'}
          icon={r.status === 'draft' ? 'edit' : 'visibility'}
          onClick={() => setOpen(r.claim.uuid)}
          menu={[{ label: 'View Claim', icon: <MenuIcon name="visibility" />, onClick: () => openClaim(r.claim.uuid) }]}
        />
      ),
    },
  ];

  return (
    <>
      <BillingToolbar el={actionsEl}>
        <BillingSearch key={rejected ? 'claims' : 'appeals'} onSearch={setSearch} placeholder="Search claim or patient" />
      </BillingToolbar>
      {rejected ? (
        <BillingTable<ClaimList>
          key="payer_rejected"
          ariaLabel="Payer rejected claims"
          columns={claimColumns}
          rows={claims.rows}
          getRowKey={(r) => r.uuid}
          minWidth={1200}
          header={header}
          searched={search.trim() !== ''}
          paging={claims.paging}
          loading={claims.isLoading}
          error={claims.isError}
        />
      ) : (
        <BillingTable<Appeal>
          key={chip}
          ariaLabel="Appeals"
          columns={appealColumns}
          rows={appeals.rows}
          getRowKey={(r) => r.uuid}
          minWidth={1300}
          header={header}
          searched={search.trim() !== ''}
          paging={appeals.paging}
          loading={appeals.isLoading}
          error={appeals.isError}
          onRowClick={(r) => setOpen(r.claim.uuid)}
        />
      )}
      {open && <AppealDialog claimUuid={open} onClose={() => setOpen(null)} success={success} error={error} />}
    </>
  );
}
