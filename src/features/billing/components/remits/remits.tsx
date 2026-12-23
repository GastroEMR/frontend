import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CustomButton, MaterialSymbol, PillTabs, SortableHeader, type DataTableColumn } from '../../../../components/common';
import { formatDate, formatMoney } from '../../../../lib/formatters';
import PermissionGate from '../../../auth/components/permission-gate';
import { useCan } from '../../../auth/hooks/use-permissions';
import AppealDialog from '../appeals/appeal-dialog';
import AddRemitDialog from './add-remit-dialog';
import DeleteRemitConfirm from './delete-remit-confirm';
import { useRemitActions, useRemitsTable, type RemitSortKey } from '../../hooks/use-remits';
import { ClippedText, LinkText, MenuIcon, RowActions, StatusChip } from '../billing-cells';
import { DASH, isFiltered, runWrite, type BillingFilters } from '../billing-format';
import BillingTable, { BillingTableHeader } from '../billing-table';
import type { BillingTabProps } from '../billing-tab-props';
import { BillingFilterButton, BillingSearch, BillingToolbar, type FilterSpec } from '../billing-toolbar';
import { useProviderOptions } from '../../hooks/use-billing-lookups';
import {
  REMIT_OUTCOME_LABEL, REMIT_OUTCOME_TONE, REMIT_SOURCE_LABEL, REMIT_SOURCE_TONE, REMIT_STATUS_LABEL, REMIT_STATUS_TONE, type Remit,
} from './remits-data';

/** Service type is the claim form the remit pays: CMS-1500 (professional) or UB-04 (facility). */
const SERVICE_TYPES = [{ key: 'professional', value: 'Professional (CMS-1500)' }, { key: 'facility', value: 'Facility (UB-04)' }];

/** All, where posting the EOB stands (Not Posted / Partially Posted / Posted), and Denied for the appeals. */
const CHIPS = [
  { value: 'all', label: 'All' },
  ...Object.entries(REMIT_STATUS_LABEL).map(([value, label]) => ({ value, label })),
  { value: 'denied', label: REMIT_OUTCOME_LABEL.denied },
];

/**
 * Remits — the payment advice (ERA) back on submitted claims, pulled from
 * Claim.MD: Paid, or Denied when the payer denied a claim on it (Appeal drafts
 * that claim's appeal). View opens the remit's own page, where it is posted.
 */
export default function Remits({ actionsEl, success, error }: BillingTabProps) {
  const [chip, setChip] = useState('all');
  const [filters, setFilters] = useState<BillingFilters>({});
  const [search, setSearch] = useState('');
  const providers = useProviderOptions();
  const table = useRemitsTable(chip, search, filters);
  const filterSpecs: FilterSpec[] = [
    { key: 'patient', label: 'Patient', options: 'patients' },
    { key: 'provider', label: 'Provider', options: providers.options },
    { key: 'kind', label: 'Service type', options: SERVICE_TYPES },
    { key: 'paid', label: 'Payment date', options: 'dates' },
    { key: 'source', label: 'Source', options: Object.entries(REMIT_SOURCE_LABEL).map(([key, value]) => ({ key, value })) },
  ];
  const actions = useRemitActions();
  const [appealing, setAppealing] = useState<string | null>(null);
  // Delete Remit: a remit keyed in by mistake, by whoever may add one.
  const canDelete = useCan('billing.upload_remit');
  const [deleting, setDeleting] = useState<Remit | null>(null);
  // Add Remit — its own upload reads an 835 or attaches a scanned EOB.
  const [adding, setAdding] = useState(false);
  const navigate = useNavigate();
  const open = (uuid: string) => navigate(`/billing/remits/${uuid}`);

  const sync = () => runWrite(async () => (await actions.sync.mutateAsync()).data.message, success, error);

  const sortable = (label: string, key: RemitSortKey) => (
    <SortableHeader label={label} direction={table.directionFor(key)} onToggle={() => table.toggleSort(key)} />
  );

  const columns: DataTableColumn<Remit>[] = [
    { id: 'control', label: 'ERA Control Number', width: 190, render: (r) => <LinkText onClick={() => open(r.id)}>{r.controlNumber || DASH}</LinkText> },
    { id: 'eraDate', label: sortable('ERA Date', 'received_at'), width: 130, render: (r) => formatDate(r.eraDate) },
    { id: 'checkEft', label: 'Check/EFT No', width: 140, render: (r) => r.checkEft || DASH },
    { id: 'method', label: 'Payment Method', width: 150, render: (r) => r.paymentMethod || DASH },
    { id: 'paymentDate', label: 'Payment Date', width: 130, render: (r) => formatDate(r.paymentDate) },
    { id: 'payer', label: 'Payer Name', width: 180, cellSx: { maxWidth: 0 }, render: (r) => <ClippedText text={r.payer || DASH} /> },
    {
      id: 'patient', label: 'Patient', width: 180, cellSx: { maxWidth: 0 },
      // One EOB can pay several patients' claims: the first by name, the rest counted.
      render: (r) => <ClippedText text={r.patients.length ? `${r.patients[0]}${r.patients.length > 1 ? ` +${r.patients.length - 1}` : ''}` : DASH} />,
    },
    { id: 'amount', label: sortable('Amount', 'paid_amount'), width: 130, render: (r) => formatMoney(r.amount, { symbol: true }) },
    { id: 'source', label: 'Source', width: 140, render: (r) => <StatusChip label={r.source} tones={REMIT_SOURCE_TONE} /> },
    { id: 'status', label: 'Status', width: 150, render: (r) => <StatusChip label={r.status} tones={REMIT_STATUS_TONE} /> },
    { id: 'outcome', label: 'Outcome', width: 130, render: (r) => <StatusChip label={REMIT_OUTCOME_LABEL[r.outcome]} tones={REMIT_OUTCOME_TONE} /> },
    {
      id: 'actions', label: 'Action', width: 90, align: 'right',
      render: (r) => (
        <RowActions
          label="View"
          icon="visibility"
          onClick={() => open(r.id)}
          menu={[
            ...(r.outcome === 'denied' ? [{
              label: 'Appeal', icon: <MenuIcon name="assignment" />, disabled: !r.deniedClaim,
              tooltip: r.deniedClaim ? undefined : 'Match the denied claim on the remit first.',
              onClick: () => { if (r.deniedClaim) setAppealing(r.deniedClaim); },
            }] : []),
            ...(canDelete && r.canDelete ? [{ label: 'Delete', icon: <MenuIcon name="delete" />, onClick: () => setDeleting(r) }] : []),
          ]}
        />
      ),
    },
  ];

  return (
    <>
      <BillingToolbar el={actionsEl}>
        <BillingSearch onSearch={setSearch} placeholder="Search check, payer, patient or claim" />
        <CustomButton icon={<MaterialSymbol name="sync" size={16} />} loading={actions.sync.isPending} onClick={() => void sync()}>Sync</CustomButton>
        <PermissionGate permission="billing.upload_remit">
          <CustomButton variant="outline" icon={<MaterialSymbol name="add" size={16} />} onClick={() => setAdding(true)}>Add Remit</CustomButton>
        </PermissionGate>
        <BillingFilterButton specs={filterSpecs} value={filters} onChange={setFilters} clearApplies />
      </BillingToolbar>
      <BillingTable<Remit>
        key={chip}
        ariaLabel="Remits"
        columns={columns}
        rows={table.rows}
        getRowKey={(r) => r.id}
        minWidth={1790}
        header={<BillingTableHeader left={<PillTabs value={chip} options={CHIPS} onChange={setChip} ariaLabel="Remit status" variant="segmented" />} />}
        searched={search.trim() !== ''}
        filtered={isFiltered(filters)}
        paging={table.paging}
        loading={table.isLoading}
        error={table.isError}
      />
      {appealing && <AppealDialog claimUuid={appealing} onClose={() => setAppealing(null)} success={success} error={error} />}
      {deleting && <DeleteRemitConfirm uuid={deleting.id} number={deleting.controlNumber} onDeleted={success} onClose={() => setDeleting(null)} />}
      {adding && <AddRemitDialog onClose={() => setAdding(false)} success={success} error={error} />}
    </>
  );
}
