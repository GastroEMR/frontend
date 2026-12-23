import { Box, Typography } from '@mui/material';
import { CustomDialog, DataTable, type DataTableColumn } from '../../../../components/common';
import { formatDate } from '../../../../lib/formatters';
import { money, numericCellSx, paymentModeOf } from '../../../billing';
import { usePatientRefunds, type RefundEntry } from '../../hooks/use-patient-billing';
import { creditFooterSx, creditTotalsSx } from './patient-chart-styles';

const amount = (value: number) => money(value.toFixed(2));

const columns: DataTableColumn<RefundEntry>[] = [
  { id: 'refunded', label: 'Refunded On', width: 120, render: (r) => formatDate(r.refundedAt) },
  // A refund has no receipt.
  // { id: 'receipt', label: 'Receipt #', width: 130, render: (r) => r.payment.receipt_number || '—' },
  {
    // Each payment the refund came out of: when it was paid, how, and how much of this refund it gave.
    id: 'from', label: 'Refunded From', width: 280,
    render: (r) => (
      <Box>
        {r.parts.map((part) => (
          <Typography key={part.payment.uuid} sx={{ fontSize: 13 }}>
            {`${formatDate(part.payment.received_at)} · ${paymentModeOf(part.payment)} · ${money(part.amount.toFixed(2), { symbol: true })}`}
          </Typography>
        ))}
      </Box>
    ),
  },
  {
    // Every invoice those payments paid — at once or later from the wallet — so what is left to refund is clear.
    id: 'invoices', label: 'Invoices Paid',
    render: (r) => (r.invoices.length
      ? <Box>{[...new Set(r.invoices)].map((line) => <Typography key={line} sx={{ fontSize: 13 }}>{line}</Typography>)}</Box>
      : '—'),
  },
  { id: 'by', label: 'Refunded By', width: 140, render: (r) => r.refundedBy || r.source },
  { id: 'refund', label: 'Refunded ($)', width: 120, align: 'right', cellSx: numericCellSx, render: (r) => amount(r.amount) },
];

/**
 * Patient Payments → Refunded's "i": every refund on the account, newest first, one line each — a refund taken from
 * several payments is one line listing them, a payment refunded twice is two — adding up to the tile.
 */
export default function RefundEntriesDialog({ patientUuid, onClose }: { patientUuid: string; onClose: () => void }) {
  const { entries, isLoading, isError } = usePatientRefunds(patientUuid, true);
  const total = entries.reduce((sum, r) => sum + r.amount, 0);

  return (
    <CustomDialog title="Refund Entries" open onClose={onClose} width="76rem">
      <DataTable<RefundEntry> ariaLabel="Refund entries" columns={columns} rows={entries} getRowKey={(r) => r.key} loading={isLoading} error={isError} />
      <Box sx={creditFooterSx}>
        <Box />
        <Typography sx={creditTotalsSx}>Total refunded {money(total.toFixed(2), { symbol: true })}</Typography>
      </Box>
    </CustomDialog>
  );
}
