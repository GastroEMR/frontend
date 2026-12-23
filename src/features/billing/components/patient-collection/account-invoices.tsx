import { useState } from 'react';
import { Box, Typography } from '@mui/material';
import { CustomButton, DataTable, MaterialSymbol, type DataTableColumn } from '../../../../components/common';
import { formatDate } from '../../../../lib/formatters';
import type { CollectionCharge } from '../../../../sdk/schemas';
import { palette } from '../../../../theme/palette';
import SettingsToneChip from '../../../settings/components/settings-tone-chip';
import PermissionGate from '../../../auth/components/permission-gate';
import { useCollectionAccount } from '../../hooks/use-collections';
import { StatusChip } from '../billing-cells';
import { DASH, leftNumericCellSx, money } from '../billing-format';
import { INVOICE_STATUS_LABEL, INVOICE_STATUS_TONE } from '../invoice/invoice-data';
import { allocationAt, allocationModeOf } from '../payments/payment-schema';
import { COLLECTION_STATUS_LABEL, COLLECTION_STATUS_TONE } from './patient-collection-data';
import { foldCellSx, paymentHeadSx, paymentRowSx, paymentTableSx, toggleSx } from './account-invoices-styles';

/** The payments applied to one invoice, newest first; one moved back to credit stays, greyed. */
function AppliedPayments({ charge }: { charge: CollectionCharge }) {
  if (!charge.payments.length) {
    return <Typography sx={{ fontSize: 13, color: palette.text.secondary }}>No payments applied to {charge.number} yet.</Typography>;
  }
  return (
    <Box role="table" aria-label={`Payments applied to ${charge.number}`} sx={paymentTableSx}>
      <Box role="row" sx={paymentHeadSx}>
        <Box role="columnheader">Date</Box>
        <Box role="columnheader">Receipt #</Box>
        <Box role="columnheader">Payment Mode</Box>
        <Box role="columnheader">Received By</Box>
        <Box role="columnheader">Applied</Box>
      </Box>
      {charge.payments.map((a) => (
        <Box key={a.uuid} role="row" sx={{ ...paymentRowSx, opacity: a.released_at ? 0.6 : 1 }}>
          <Box role="cell">{formatDate(allocationAt(a))}</Box>
          <Box role="cell">{a.payment.receipt_number || DASH}</Box>
          <Box role="cell">{allocationModeOf(a)}{a.released_at ? ' · moved to credit' : ''}</Box>
          <Box role="cell">{a.payment.received_by || DASH}</Box>
          <Box role="cell" sx={{ fontWeight: 600 }}>{money(a.amount, { symbol: true })}</Box>
        </Box>
      ))}
    </Box>
  );
}

/**
 * A patient's invoices still owing (unpaid / partially paid; paid and written-off are hidden), each with what it billed, what was paid and what is
 * still due; a row folds out to the payments applied to that invoice. Shown in
 * the account dialog and under a patient's row in the worklist.
 */
export default function AccountInvoices({ charges, total, loading, error, onWriteOff }: {
  charges: CollectionCharge[];
  /** The account's total outstanding, for the footer. */
  total?: string;
  loading?: boolean;
  error?: boolean;
  /** Adds the Write Off action (the account dialog). */
  onWriteOff?: (charge: CollectionCharge) => void;
}) {
  const [open, setOpen] = useState<string[]>([]);
  const toggle = (invoice: string) => setOpen((current) => (current.includes(invoice) ? current.filter((i) => i !== invoice) : [...current, invoice]));

  const columns: DataTableColumn<CollectionCharge>[] = [
    {
      id: 'toggle', label: '', width: 44,
      render: (c) => {
        const on = open.includes(c.invoice);
        return (
          <Box component="button" type="button" aria-expanded={on} aria-label={`${on ? 'Hide' : 'Show'} payments applied to ${c.number}`} onClick={() => toggle(c.invoice)} sx={toggleSx}>
            <MaterialSymbol name={on ? 'keyboard_arrow_down' : 'chevron_right'} size={20} />
          </Box>
        );
      },
    },
    { id: 'number', label: 'Invoice #', render: (c) => c.number },
    { id: 'date', label: 'Date', render: (c) => formatDate(c.date) },
    { id: 'entity', label: 'Entity', render: (c) => <SettingsToneChip label={c.entity} tone={c.entity === 'ASC' ? 'info' : 'neutral'} outlined /> },
    { id: 'type', label: 'Type', render: (c) => c.description || DASH },
    { id: 'total', label: 'Total', cellSx: leftNumericCellSx, render: (c) => money(c.total, { symbol: true }) },
    { id: 'paid', label: 'Paid', cellSx: leftNumericCellSx, render: (c) => money(c.paid, { symbol: true }) },
    { id: 'balance', label: 'Balance', cellSx: { ...leftNumericCellSx, fontWeight: 600 }, render: (c) => (c.with_agency
      // With the agency: the amount reads red, so it is not mistaken for what the practice still chases.
      ? <Box component="span" sx={{ color: palette.negative.main }}>{money(c.amount, { symbol: true })}</Box>
      : money(c.amount, { symbol: true })) },
    { id: 'age', label: 'Age', cellSx: leftNumericCellSx, render: (c) => `${c.age}d` },
    { id: 'payments', label: 'Payments', cellSx: leftNumericCellSx, render: (c) => c.payments.length },
    { id: 'status', label: 'Status', render: (c) => (c.with_agency
      ? <StatusChip label={COLLECTION_STATUS_LABEL.with_agency} tones={COLLECTION_STATUS_TONE} />
      : <StatusChip label={INVOICE_STATUS_LABEL[c.status]} tones={INVOICE_STATUS_TONE} />) },
    ...(onWriteOff ? [{
      id: 'writeOff', label: '', align: 'right' as const,
      render: (c: CollectionCharge) => (
        <PermissionGate permission="billing.write_off_balance">
          <CustomButton variant="text" size="sm" onClick={() => onWriteOff(c)}>Write Off</CustomButton>
        </PermissionGate>
      ),
    }] : []),
  ];

  return (
    <DataTable<CollectionCharge>
      columns={columns}
      rows={charges.filter((c) => Number(c.amount) > 0)}
      getRowKey={(c) => c.invoice}
      ariaLabel="Invoices"
      minWidth={980}
      loading={loading}
      skeletonRows={2}
      error={error}
      renderExpanded={(c) => (open.includes(c.invoice) ? <AppliedPayments charge={c} /> : null)}
      expandedCellSx={foldCellSx}
      footer={total !== undefined ? (
        <Box sx={{ display: 'flex', justifyContent: 'space-between', fontSize: 14, fontWeight: 600 }}>
          <span>Total Outstanding</span>
          <span>{money(total, { symbol: true })}</span>
        </Box>
      ) : undefined}
    />
  );
}

/** Under a patient's row in the worklist: that patient's invoices, read when the row is opened. */
export function PatientInvoicesFold({ patientUuid }: { patientUuid: string }) {
  const { account, isLoading, isError } = useCollectionAccount(patientUuid);
  return <AccountInvoices charges={account?.charges ?? []} total={account?.total} loading={isLoading} error={isError} />;
}
