import { useState } from 'react';
import { Box, Typography } from '@mui/material';
import { ConfirmationPopUp, CustomButton, MaterialSymbol, type DataTableColumn } from '../../../../components/common';
import { formatDate } from '../../../../lib/formatters';
import type { CollectionRow } from '../../../../sdk/schemas';
import { palette } from '../../../../theme/palette';
import SettingsToneChip from '../../../settings/components/settings-tone-chip';
import PermissionGate from '../../../auth/components/permission-gate';
import { useCan, useItemGate } from '../../../auth/hooks/use-permissions';
import { exportCollections, useCollectionActions, useCollectionsTable } from '../../hooks/use-collections';
import { LinkText, MenuIcon, PatientCell, RowActions, StatusChip } from '../billing-cells';
import { apiMessage, DASH, isFiltered, leftNumericCellSx, money, runWrite, secondaryTextSx, type BillingFilters } from '../billing-format';
import BillingTable from '../billing-table';
import type { BillingTabProps } from '../billing-tab-props';
import { BillingFilterButton, BillingToolbar, BulkButton, type FilterSpec } from '../billing-toolbar';
import CollectPaymentDialog from '../payments/collect-payment-dialog';
import CollectionReceiptDialog from '../payments/collection-receipt-dialog';
import ReceiptDialog from '../payments/receipt-dialog';
import AgencyReleaseDrawer from './agency-release-drawer';
import { thinScrollbarSx } from '../../../../theme/scrollbar';
import AgencyDrawer from './agency-drawer';
import AccountDialog, { type AccountAction } from './account-dialog';
import { PatientInvoicesFold } from './account-invoices';
import { toggleSx } from './account-invoices-styles';
import PaymentPlanDialog from './payment-plan-dialog';
import {
  ATTEMPT_BANDS, canRemoveFromAgency, canSendToAgency, COLLECTION_BUCKET_TONE, COLLECTION_STATUS_LABEL, COLLECTION_STATUS_TONE, COLLECTION_THRESHOLD,
} from './patient-collection-data';

const FILTERS: FilterSpec[] = [
  { key: 'status', label: 'Status', options: Object.entries(COLLECTION_STATUS_LABEL).map(([key, value]) => ({ key, value })) },
  { key: 'bucket', label: 'Ageing bucket', options: [
    ...['7', '15', '30', '60'].map((key) => ({ key, value: `Last ${key} days` })),
    { key: '60+', value: 'Over 60 days' },
  ] },
  { key: 'attempts', label: 'Attempts', options: ATTEMPT_BANDS },
  { key: 'entity', label: 'Entity', options: ['Clinic', 'ASC'] },
  { key: 'balance', label: 'Balance', options: [{ key: 'chase', value: 'Worth chasing' }, { key: 'below', value: 'Below threshold' }] },
];

/** Money owed at one entity; zero is a dash so a column of nothing-to-do reads quieter than debts. */
const entityCell = (value: string) => (Number(value) > 0 ? money(value, { symbol: true }) : DASH);

// A notice from a row's menu carries that row, so the confirmation can name the patient and the amount.
type Action = { kind: Exclude<AccountAction, 'notice'>; row: CollectionRow } | { kind: 'notice'; patients: string[]; rows: CollectionRow[] };

const noticeMessage = (action: Action | null) => {
  if (action?.kind !== 'notice') return '';
  const { rows, patients } = action;
  const [row] = rows;
  if (rows.length !== 1 || patients.length !== 1) {
    // The toolbar's pick: name each patient with what the statement is for. A pick that reaches past this page names only the ones in view.
    const minimum = money(String(COLLECTION_THRESHOLD), { symbol: true });
    const other = patients.length - rows.length;
    return (
      <>
        <Typography component="div" sx={{ fontSize: 14, mb: 1 }}>
          Send a balance statement to {patients.length} patients? Balances under {minimum} and patients with no email on file are skipped.
        </Typography>
        <Box component="ul" sx={{ m: 0, pl: 2.5, textAlign: 'left', fontSize: 13.5, maxHeight: 160, overflowY: 'auto', ...thinScrollbarSx }}>
          {rows.map((r) => (
            <li key={r.patient}>
              <strong>{r.name}</strong> — {money(r.total, { symbol: true })}{Number(r.total) < COLLECTION_THRESHOLD ? ` (under the ${minimum} minimum, skipped)` : ''}
            </li>
          ))}
          {other > 0 && <li>and {other} more selected on other pages</li>}
        </Box>
      </>
    );
  }
  if (Number(row.total) < COLLECTION_THRESHOLD) {
    return <><strong>{row.name}</strong> owes {money(row.total, { symbol: true })}, under the ${COLLECTION_THRESHOLD} minimum — no statement will be sent.</>;
  }
  return <>Send a balance statement to <strong>{row.name}</strong> for {money(row.total, { symbol: true })}? It is skipped if no email is on file.</>;
};

/**
 * Patient Collection — one row per patient account (not per charge). Clinic
 * and ASC are owed separately because they are chased separately; the total
 * is their sum, flagged when it is too small to be worth a phone call. The
 * status is the API's ladder (new balance → statement due → notice sent →
 * ready to escalate → agency), never set by hand.
 */
export default function PatientCollection({ actionsEl, success, error }: BillingTabProps) {
  const [selected, setSelected] = useState<string[]>([]);
  const [filters, setFilters] = useState<BillingFilters>({});
  const [viewing, setViewing] = useState<string | null>(null);
  // The patients whose invoices are folded out under their row.
  const [open, setOpen] = useState<string[]>([]);
  const [action, setAction] = useState<Action | null>(null);
  const [receipt, setReceipt] = useState<string | null>(null);
  const [collected, setCollected] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);
  const table = useCollectionsTable(filters);
  const { notices } = useCollectionActions();
  const gate = useItemGate();
  const canNotice = useCan('billing.send_collections_letter');

  const act = (kind: AccountAction, row: CollectionRow) => setAction(kind === 'notice' ? { kind, patients: [row.patient], rows: [row] } : { kind, row });

  const sendNotices = async (patients: string[]) => {
    const sent = await runWrite(async () => (await notices.mutateAsync({ data: { patients } })).data.message, success, error);
    if (sent) setSelected((current) => current.filter((uuid) => !patients.includes(uuid)));
    setAction(null);
  };

  const download = async () => {
    setExporting(true);
    try {
      await exportCollections(filters);
    } catch (e) {
      error(apiMessage(e));
    } finally {
      setExporting(false);
    }
  };

  const toggle = (patient: string) => setOpen((current) => (current.includes(patient) ? current.filter((p) => p !== patient) : [...current, patient]));

  const columns: DataTableColumn<CollectionRow>[] = [
    {
      id: 'toggle', label: '', width: 44,
      render: (r) => {
        const on = open.includes(r.patient);
        return (
          <Box component="button" type="button" aria-expanded={on} aria-label={`${on ? 'Hide' : 'Show'} ${r.name}'s invoices`} onClick={() => toggle(r.patient)} sx={toggleSx}>
            <MaterialSymbol name={on ? 'keyboard_arrow_down' : 'chevron_right'} size={20} />
          </Box>
        );
      },
    },
    { id: 'id', label: 'Account #', width: 120, render: (r) => <LinkText onClick={() => setViewing(r.patient)}>#{r.account_number}</LinkText> },
    { id: 'patient', label: 'Patient Name', width: 210, render: (r) => <PatientCell patient={{ name: r.name, mrn: r.mrn, dob: null, sex: '' }} sub="mrn" /> },
    { id: 'clinic', label: 'Clinic', width: 110, cellSx: leftNumericCellSx, render: (r) => entityCell(r.clinic) },
    { id: 'asc', label: 'ASC', width: 120, cellSx: leftNumericCellSx, render: (r) => entityCell(r.asc) },
    {
      id: 'total', label: 'Total Outstanding', width: 180, cellSx: leftNumericCellSx,
      render: (r) => (
        <Box>
          <Typography sx={{ fontSize: 14, fontWeight: 600 }}>{money(r.total, { symbol: true })}</Typography>
          {Number(r.total) < COLLECTION_THRESHOLD && <Typography sx={secondaryTextSx}>below threshold</Typography>}
        </Box>
      ),
    },
    {
      id: 'bucket', label: 'Ageing', width: 150,
      render: (r) => <SettingsToneChip label={`${r.age_days} ${r.age_days === 1 ? 'day' : 'days'}`} tone={COLLECTION_BUCKET_TONE[r.bucket] ?? 'neutral'} outlined />,
    },
    { id: 'attempts', label: 'Notice Attempts', width: 150, cellSx: leftNumericCellSx, render: (r) => r.attempts },
    { id: 'status', label: 'Status', width: 170, render: (r) => <StatusChip label={COLLECTION_STATUS_LABEL[r.status]} tones={COLLECTION_STATUS_TONE} /> },
    { id: 'lastNotice', label: 'Last Notice', width: 120, render: (r) => formatDate(r.last_notice_at) },
    { id: 'plan', label: 'Payment Plan', width: 130, render: (r) => (r.plan ? <SettingsToneChip label="Active" tone="success" outlined /> : DASH) },
    { id: 'lastPayment', label: 'Last Payment', width: 130, render: (r) => formatDate(r.last_payment_at) },
    {
      id: 'actions', label: 'Actions', width: 90, align: 'right',
      render: (r) => (
        <RowActions
          label="View Account"
          icon="visibility"
          onClick={() => setViewing(r.patient)}
          menu={[
            { label: 'View Account', icon: <MenuIcon name="visibility" />, onClick: () => setViewing(r.patient) },
            gate({ label: 'Send Notice', icon: <MenuIcon name="mail" />, onClick: () => act('notice', r) }, 'billing.send_collections_letter'),
            // gate({ label: 'Start Payment Plan', icon: <MenuIcon name="payments" />, onClick: () => act('plan', r), disabled: !!r.plan }, 'billing.collect_payment'),
            gate({ label: 'Record Payment', icon: <MenuIcon name="attach_money" />, onClick: () => act('payment', r) }, 'billing.collect_payment'),
            gate({ label: 'Send to Agency', icon: <MenuIcon name="send" />, color: palette.negative.main, onClick: () => act('agency', r), disabled: !canSendToAgency(r) }, 'billing.send_collections_letter'),
            gate({ label: 'Remove from Agency', icon: <MenuIcon name="cancel" />, onClick: () => act('release', r), disabled: !canRemoveFromAgency(r) }, 'billing.send_collections_letter'),
          ]}
        />
      ),
    },
  ];

  return (
    <>
      <BillingToolbar el={actionsEl}>
        {/* Export is the filtered list, not the ticked rows — so it sits apart from the bulk verb. */}
        <PermissionGate permission="billing.export_billing_documents">
          <CustomButton variant="outline" icon={<MaterialSymbol name="download" size={16} />} loading={exporting} onClick={() => void download()}>Export</CustomButton>
        </PermissionGate>
        {canNotice
          ? <BulkButton label="Send notice" count={selected.length} onClick={() => setAction({ kind: 'notice', patients: selected, rows: table.rows.filter((r) => selected.includes(r.patient)) })} />
          : <PermissionGate permission="billing.send_collections_letter"><CustomButton>Send notice</CustomButton></PermissionGate>}
        <BillingFilterButton specs={FILTERS} value={filters} onChange={setFilters} />
      </BillingToolbar>
      <BillingTable<CollectionRow>
        ariaLabel="Patient collection accounts"
        columns={columns}
        rows={table.rows}
        getRowKey={(r) => r.patient}
        selection={{ selected, onChange: setSelected }}
        minWidth={1800}
        renderExpanded={(r) => (open.includes(r.patient) ? <PatientInvoicesFold patientUuid={r.patient} /> : null)}
        filtered={isFiltered(filters)}
        paging={table.paging}
        loading={table.isLoading}
        error={table.isError}
      />

      <AccountDialog patientUuid={viewing} onClose={() => setViewing(null)} onAction={act} success={success} />
      <ConfirmationPopUp
        open={action?.kind === 'notice'}
        title="Send Notice"
        confirmLabel="Send Notice"
        loading={notices.isPending}
        message={noticeMessage(action)}
        onConfirm={() => action?.kind === 'notice' && void sendNotices(action.patients)}
        onClose={() => setAction(null)}
      />
      {action?.kind === 'plan' && (
        <PaymentPlanDialog
          patient={{ uuid: action.row.patient, name: action.row.name, total: action.row.total }}
          onClose={() => setAction(null)}
          onStarted={success}
        />
      )}
      {action?.kind === 'payment' && (
        <CollectPaymentDialog
          onClose={() => setAction(null)}
          patient={{ uuid: action.row.patient, name: action.row.name, mrn: action.row.mrn }}
          pickInvoices
          owed={action.row}
          onPaid={(collected) => {
            success(`${money(collected.total, { symbol: true })} collected — receipt ${collected.receipt_number ?? ''}.`);
            setCollected(collected.uuid);
          }}
        />
      )}
      {action?.kind === 'agency' && <AgencyDrawer row={action.row} onClose={() => setAction(null)} success={success} />}
      {action?.kind === 'release' && <AgencyReleaseDrawer row={action.row} onClose={() => setAction(null)} success={success} />}
      <ReceiptDialog uuid={receipt} onClose={() => setReceipt(null)} onError={error} />
      <CollectionReceiptDialog uuid={collected} onClose={() => setCollected(null)} onError={error} />
    </>
  );
}
