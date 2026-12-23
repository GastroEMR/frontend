import { useState, type ReactNode } from 'react';
import { Box, Typography } from '@mui/material';
import {
  CardSkeleton, CustomButton, CustomDialog, DataTable, compactDialogFooterSx, compactDialogSx,
  type DataTableColumn,
} from '../../../../components/common';
import { formatDate, formatDateTime } from '../../../../lib/formatters';
import type { CollectionCharge, CollectionEvent, CollectionRow } from '../../../../sdk/schemas';
import { palette } from '../../../../theme/palette';
import { thinScrollbarSx } from '../../../../theme/scrollbar';
import PermissionGate from '../../../auth/components/permission-gate';
import { useCollectionAccount } from '../../hooks/use-collections';
import { useInvoiceActions } from '../../hooks/use-invoices';
import { StatusChip } from '../billing-cells';
import { DASH, money, numericCellSx } from '../billing-format';
import { allocationAt, allocationModeOf } from '../payments/payment-schema';
import WriteOffConfirm from '../payments/write-off-confirm';
import AccountInvoices from './account-invoices';
import { bucketLabel, COLLECTION_STATUS_LABEL, COLLECTION_STATUS_TONE } from './patient-collection-data';

export type AccountAction = 'notice' | 'plan' | 'payment' | 'agency' | 'release';

type HistoryRow = { key: string; at: string; date: string; action: string; detail: string; amount: CollectionEvent['balance']; by: string };

// Divider under each key/value pair; none under the last grid row (last 2 on md, last 1 on xs).
const factRowSx = {
  display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 2, py: 0.75,
  borderBottom: `1px solid ${palette.stroke['03']}`,
  '&:last-of-type': { borderBottom: 'none' },
  '&:nth-last-of-type(2)': { borderBottom: { md: 'none' } },
};

/**
 * One patient account: the facts the row summarises, every invoice of the
 * patient (paid and written-off too) — billed, paid and due, each folding out to the payments
 * applied to it — and the notice / agency history. Record Payment hands back to
 * the tab, which owns the payment dialog the row menu opens too.
 */
export default function AccountDialog({ patientUuid, onClose, onAction, success }: {
  patientUuid: string | null;
  onClose: () => void;
  onAction: (action: AccountAction, account: CollectionRow) => void;
  success: (message: string) => void;
}) {
  const { account, isLoading, isError } = useCollectionAccount(patientUuid);
  const { writeOff } = useInvoiceActions();
  const [writingOff, setWritingOff] = useState<CollectionCharge | null>(null);
  if (!patientUuid) return null;

  const facts: [string, ReactNode][] = account ? [
    ['MRN', account.mrn],
    ['Email', account.email || DASH],
    ['Status', <StatusChip key="s" label={COLLECTION_STATUS_LABEL[account.status]} tones={COLLECTION_STATUS_TONE} />],
    ['Ageing', `${bucketLabel(account.bucket)} days (${account.age_days}d)`],
    ['Attempts', account.attempts],
    ['Last Notice', formatDate(account.last_notice_at)],
    ['Last Payment', formatDate(account.last_payment_at)],
    ['Payment Plan', account.plan ? 'Active' : 'None'],
    ['Clinic / ASC', `${money(account.clinic, { symbol: true })} / ${money(account.asc, { symbol: true })}`],
    ['Total Outstanding', money(account.total, { symbol: true })],
  ] : [];

  // Notices / agency hand-offs and every payment applied to these invoices, newest first.
  const history: HistoryRow[] = account ? [
    ...account.events.map((e) => ({
      key: e.uuid,
      at: e.occurred_at,
      date: formatDateTime(e.occurred_at),
      action: e.kind === 'agency' ? 'Sent to agency' : e.kind === 'release' ? 'Removed from agency' : `Notice${e.channel ? ` (${e.channel})` : ''}`,
      detail: ([e.kind === 'agency' ? `${e.note} (${e.sent_to}${e.channel ? '' : ' - email not sent'})` : e.note || e.sent_to, e.kind !== 'notice' && Array.isArray(e.invoices) ? e.invoices.join(', ') : ''].filter(Boolean).join(' · ')) || DASH,
      amount: e.balance,
      by: e.actor_name || DASH,
    })),
    ...account.charges.flatMap((c) => c.payments.map((a) => ({
      key: a.uuid,
      at: allocationAt(a),
      date: formatDate(allocationAt(a)),
      action: `Payment (${allocationModeOf(a)})${a.released_at ? ' · moved to credit' : ''}`,
      detail: [c.number, a.payment.receipt_number].filter(Boolean).join(' · '),
      amount: a.amount,
      by: a.payment.received_by || DASH,
    }))),
  ].sort((x, y) => String(y.at).localeCompare(String(x.at))) : [];

  const historyColumns: DataTableColumn<HistoryRow>[] = [
    { id: 'when', label: 'Date', render: (h) => h.date },
    { id: 'action', label: 'Action', render: (h) => h.action },
    { id: 'detail', label: 'Details', render: (h) => h.detail },
    { id: 'amount', label: 'Amount', align: 'right', cellSx: numericCellSx, render: (h) => money(h.amount, { symbol: true }) },
    { id: 'by', label: 'By', render: (h) => h.by },
  ];

  const title = account ? `Account #${account.account_number} — ${account.name}` : 'Account';

  return (
    <CustomDialog open title={title} onClose={onClose} width={{ xs: '95vw', md: 1040 }} sx={compactDialogSx}>
      {/* No shrinking: a squeezed table hides its rows with no way to reach them; the body scrolls instead. */}
      <Box sx={{ p: '6px', display: 'flex', flexDirection: 'column', gap: 1.5, maxHeight: '70vh', overflowY: 'auto', '& > *': { flexShrink: 0 }, ...thinScrollbarSx }}>
        {isLoading && <CardSkeleton fields={8} />}
        {isError && <Typography sx={{ fontSize: 14, color: palette.text.secondary }}>This account could not be loaded. Close it and try again.</Typography>}
        {account && (
          <>
            <Box sx={{ px: 2, py: 1, borderRadius: '8px', backgroundColor: palette.stroke['02'], display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' }, columnGap: 4 }}>
              {facts.map(([label, value]) => (
                <Box key={label} sx={factRowSx}>
                  <Typography sx={{ fontSize: 13, fontWeight: 700, color: palette.text.primary }}>{label}</Typography>
                  <Box sx={{ fontSize: 14, color: palette.text.primary }}>{value}</Box>
                </Box>
              ))}
            </Box>
            <Typography sx={{ fontSize: 15, fontWeight: 600, color: palette.text.primary }}>Invoices</Typography>
            <AccountInvoices charges={account.charges} total={account.total} onWriteOff={setWritingOff} />
            <Typography sx={{ fontSize: 15, fontWeight: 600, color: palette.text.primary }}>History</Typography>
            {history.length
              ? (
                // Every notice and payment, scrolling in its own box past ~6 rows.
                <Box sx={{ maxHeight: 320, overflowY: 'auto', ...thinScrollbarSx }}>
                  <DataTable<HistoryRow> columns={historyColumns} rows={history} getRowKey={(h) => h.key} ariaLabel="Collection history" minWidth={640} />
                </Box>
              )
              : <Typography sx={{ fontSize: 13, color: palette.text.secondary }}>No notices or payments yet.</Typography>}
          </>
        )}
      </Box>
      <Box sx={{ ...compactDialogFooterSx, flexWrap: 'wrap' }}>
        <CustomButton variant="outline" onClick={onClose}>Close</CustomButton>
        {account && (
          <PermissionGate permission="billing.send_collections_letter">
            <CustomButton variant="outline" onClick={() => onAction('notice', account)}>Send Notice</CustomButton>
          </PermissionGate>
        )}
        {account && (
          <PermissionGate permission="billing.collect_payment">
            <CustomButton onClick={() => onAction('payment', account)}>Record Payment</CustomButton>
          </PermissionGate>
        )}
      </Box>

      {writingOff && (
        <WriteOffConfirm
          number={writingOff.number}
          amount={writingOff.amount}
          onWriteOff={async (reason) => {
            await writeOff.mutateAsync({ uuid: writingOff.invoice, data: { reason } });
            success(`${money(writingOff.amount, { symbol: true })} written off on ${writingOff.number}.`);
          }}
          onClose={() => setWritingOff(null)}
        />
      )}
    </CustomDialog>
  );
}
