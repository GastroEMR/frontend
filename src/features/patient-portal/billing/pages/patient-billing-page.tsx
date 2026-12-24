import { useEffect, useState } from 'react';
import CollectionsNotice from '../../components/collections-notice';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { Box, Typography } from '@mui/material';
import {
  CustomButton, CustomCheckbox, DataTable, MaterialSymbol, Paginator, StatTiles, TruncatedText, type DataTableColumn, type StatTile,
} from '../../../../components/common';
import { ActionMenu } from '../../../../components/common/action-menu';
import { useSnackbar } from '../../../../hooks/use-snackbar';
import { formatDate, formatDateTime, formatMoney } from '../../../../lib/formatters';
import {
  getPatientPortalBillingAccountStatementRetrieveQueryKey, getPatientPortalBillingPaymentsListQueryKey, getPatientPortalBillingStatementsListQueryKey,
} from '../../../../sdk/patient-portal-billing';
import type { InvoiceList, PortalPayment } from '../../../../sdk/schemas';
import { palette } from '../../../../theme/palette';
import { INVOICE_STATUS_LABEL, paymentModeOf, type SheetAction } from '../../../billing';
import { COVERAGE_VISITS, EMPTY_COVERAGE_STATE, PatientEstimate } from '../../../schedule';
import PortalTag from '../../components/portal-tag';
import { InvoiceStatementSheet, ReceiptSheet, SelectedReceiptsSheet, StatementReceiptsSheet, StatementSheet } from '../components/portal-billing-sheets';
import { usePortalAccountSummary, usePortalPayments, usePortalStatements } from '../hooks/use-portal-billing';
import { PAYMENT_STATUS, paymentApplied, paymentNote, STATEMENT_TONE } from '../utils/billing-labels';

type Tab = 'statements' | 'payments' | 'estimates';
/** The sample estimate already approved for the demo patient; none on the real API, and then no tab. */
const ESTIMATE = COVERAGE_VISITS.find(({ approvedBy }) => approvedBy);
const TABS: { id: Tab; label: string }[] = [
  { id: 'statements', label: 'Statements' },
  { id: 'payments', label: 'Payment History' },
  ...(ESTIMATE ? [{ id: 'estimates' as const, label: 'Estimates' }] : []),
];

/** A PDF being made: which document, of which row. */
type Sheet = { kind: 'statement' | 'invoiceStatement' | 'receipts' | 'receipt' | 'selected'; uuid: string; action: SheetAction };

const usd = (value: string) => formatMoney(Number(value), { symbol: true });
const dateSx = { color: palette.primary.main, whiteSpace: 'nowrap' } as const;
const accountBarSx = {
  display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 2, flexWrap: 'wrap',
  p: 2, borderRadius: 1.5, border: `1px solid ${palette.neutral['10']}`, backgroundColor: palette.solid.white,
} as const;

/**
 * Billing — the record's statements (the practice's invoices) and its payment history.
 *
 * Make Payment opens Collect Payment (`/patient/billing/pay/:uuid`), where the patient pays with a card through
 * Stripe; it comes back here with `?checkout=success`.
 * Each statement downloads as the practice's invoice PDF, and its receipts as one consolidated receipt; each
 * payment downloads as its receipt — all on the practice's letterhead.
 */
export default function PatientBillingPage() {
  const [params, setParams] = useSearchParams();
  const tab: Tab = TABS.find(({ id }) => id === params.get('tab'))?.id ?? 'statements';
  const [sheet, setSheet] = useState<Sheet | null>(null);
  const { showSuccess, showError, snackbar } = useSnackbar();
  const queryClient = useQueryClient();
  const checkout = params.get('checkout');

  useEffect(() => {
    if (!checkout) return;
    if (checkout === 'success') {
      showSuccess('Thank you — your payment was received. Your receipt is in Payment History.');
      // The webhook may land a moment after the browser does.
      void queryClient.invalidateQueries({ queryKey: getPatientPortalBillingStatementsListQueryKey() });
      void queryClient.invalidateQueries({ queryKey: getPatientPortalBillingPaymentsListQueryKey() });
      void queryClient.invalidateQueries({ queryKey: getPatientPortalBillingAccountStatementRetrieveQueryKey() });
    } else {
      showError('Payment cancelled. Nothing was charged.');
    }
    setParams((current) => {
      current.delete('checkout');
      current.delete('stripe_payment');
      return current;
    }, { replace: true });
  }, [checkout, showSuccess, showError, queryClient, setParams]);

  const onDone = (ok: boolean) => {
    setSheet(null);
    if (!ok) showError('Could not generate the PDF. Please try again.');
  };
  const busy = (kind: Sheet['kind'], uuid: string) => sheet?.kind === kind && sheet.uuid === uuid;
  // Payments ticked in Payment History; View / Download PDF make their receipts.
  const [selected, setSelected] = useState<string[]>([]);
  const { summary, isLoading: summaryLoading } = usePortalAccountSummary();
  const balance = Number(summary?.balance ?? 0);
  const wallet = Number((summary as { wallet?: string } | undefined)?.wallet ?? 0);
  // What the patient was charged, paid and still owes, all billing units together (KAN-1657).
  const tiles: StatTile[] = [
    { label: 'Total Charges', value: usd(summary?.total_charges ?? '0'), icon: 'attach_money', tone: 'neutral' },
    { label: 'Payments', value: usd(summary?.total_payments ?? '0'), icon: 'payments', tone: 'brand' },
    { label: 'Adjustments', value: usd(summary?.total_adjustments ?? '0'), icon: 'sell', tone: 'info', meta: 'Write-offs and cancellations' },
    // No green check before the balance is known: loading reads as a neutral tile.
    summaryLoading
      ? { label: 'Balance Due', value: '', icon: 'attach_money', tone: 'neutral' }
      : { label: 'Balance Due', value: usd(summary?.balance ?? '0'), icon: balance > 0 ? 'warning' : 'check_circle', tone: balance > 0 ? 'critical' : 'brand' },
    // Paid and not yet applied to a statement (the API's `wallet`, read untyped until `npm run sdk:gen`).
    ...(wallet > 0 ? [{ label: 'Credit on File', value: usd(wallet.toFixed(2)), icon: 'check_circle', tone: 'brand', meta: 'Applies to your next statement' } as StatTile] : []),
  ];

  return (
    <Box sx={{ display: 'grid', gap: 2 }}>
      <Typography component="h1" sx={{ fontSize: { xs: 20, md: 23 }, fontWeight: 700, letterSpacing: '-0.015em', color: palette.text.primary }}>
        Billing
      </Typography>
      <CollectionsNotice />
      <StatTiles tiles={tiles} columns={4} dense slider loading={summaryLoading} />
      <Box sx={accountBarSx}>
        <Box>
          <Typography sx={{ fontSize: 15, fontWeight: 600, color: palette.text.primary }}>{tab === 'estimates' ? 'Estimates' : 'Account Statement'}</Typography>
          <Typography sx={{ fontSize: 13, color: palette.text.secondary }}>
            {tab === 'estimates' ? 'What we expect a coming visit to cost you.' : tab === 'payments'
              ? 'Select payments to view or download their receipts.'
              : 'Open a statement\'s menu to view its invoice, statement or receipts.'}
          </Typography>
        </Box>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
          {tab === 'payments' && (
            <>
              <CustomButton variant="outline" size="sm" icon={<MaterialSymbol name="visibility" size={16} />}
                loading={busy('selected', 'view')} disabled={!selected.length || !!sheet} onClick={() => setSheet({ kind: 'selected', uuid: 'view', action: 'view' })}>
                View PDF
              </CustomButton>
              <CustomButton size="sm" icon={<MaterialSymbol name="download" size={16} />}
                loading={busy('selected', 'download')} disabled={!selected.length || !!sheet} onClick={() => setSheet({ kind: 'selected', uuid: 'download', action: 'download' })}>
                Download PDF
              </CustomButton>
            </>
          )}
        </Box>
      </Box>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', border: `1px solid ${palette.neutral['10']}`, borderRadius: 1.5, overflow: 'hidden', backgroundColor: palette.solid.white, width: 'fit-content' }}>
        {TABS.map((t) => (
          <Box
            key={t.id}
            component="button"
            type="button"
            aria-pressed={tab === t.id}
            onClick={() => setParams(t.id === 'statements' ? {} : { tab: t.id })}
            sx={{
              px: 2, py: 1.25, border: 0, borderRight: `1px solid ${palette.neutral['10']}`, '&:last-of-type': { borderRight: 'none' },
              fontFamily: 'inherit', fontSize: 14, fontWeight: tab === t.id ? 600 : 500, cursor: 'pointer',
              color: tab === t.id ? palette.primary['80'] : palette.text.secondary,
              backgroundColor: tab === t.id ? palette.primary['00'] : palette.solid.white,
            }}
          >
            {t.label}
          </Box>
        ))}
      </Box>

      {tab === 'estimates' && ESTIMATE ? <Estimate visit={ESTIMATE} /> : tab === 'statements'
        ? <Statements onSheet={setSheet} busy={busy} />
        : <Payments onSheet={setSheet} busy={busy} selected={selected} onSelect={setSelected} />}

      {sheet?.kind === 'statement' && <StatementSheet uuid={sheet.uuid} action={sheet.action} onDone={onDone} />}
      {sheet?.kind === 'invoiceStatement' && <InvoiceStatementSheet uuid={sheet.uuid} action={sheet.action} onDone={onDone} />}
      {sheet?.kind === 'receipts' && <StatementReceiptsSheet uuid={sheet.uuid} action={sheet.action} onDone={onDone} />}
      {sheet?.kind === 'selected' && <SelectedReceiptsSheet uuids={selected} action={sheet.action} onDone={onDone} />}
      {sheet?.kind === 'receipt' && <ReceiptSheet uuid={sheet.uuid} action={sheet.action} onDone={onDone} />}
      {snackbar}
    </Box>
  );
}

interface TableProps {
  onSheet: (sheet: Sheet) => void;
  busy: (kind: Sheet['kind'], uuid: string) => boolean;
}

/** The estimate for a coming visit, and the way to ask about it. */
function Estimate({ visit }: { visit: NonNullable<typeof ESTIMATE> }) {
  const navigate = useNavigate();
  return (
    <Box sx={{ display: 'grid', gap: 2, maxWidth: 560 }}>
      <PatientEstimate visit={visit} state={EMPTY_COVERAGE_STATE} />
      <Typography sx={{ fontSize: 12, color: palette.text.secondary }}>Simulated: a sample estimate. No insurer was asked.</Typography>
      <Box><CustomButton onClick={() => navigate('/patient/messages')}>Ask a question about this</CustomButton></Box>
    </Box>
  );
}

function Statements({ onSheet, busy }: TableProps) {
  const { rows, count, isLoading, isError, page, rowsPerPage, goToPage, setRowsPerPage } = usePortalStatements();
  const navigate = useNavigate();

  const columns: DataTableColumn<InvoiceList>[] = [
    { id: 'number', label: 'Statement #', width: 130, render: (row) => <Typography sx={{ fontSize: 14, fontWeight: 600 }}>{row.invoice_number}</Typography> },
    { id: 'provider', label: 'Provider', render: (row) => row.provider?.name || row.practice || '—' },
    { id: 'generated', label: 'Generated On', width: 210, render: (row) => <Box component="span" sx={dateSx}>{formatDateTime(row.created_at)}</Box> },
    { id: 'due', label: 'Due Date', width: 120, render: (row) => formatDate(row.due_date) },
    { id: 'balance', label: 'Statement Balance', width: 150, render: (row) => usd(row.balance) },
    { id: 'status', label: 'Status', width: 140, render: (row) => <PortalTag label={INVOICE_STATUS_LABEL[row.status]} tone={STATEMENT_TONE[row.status]} /> },
    {
      id: 'actions', label: 'Actions', width: 80, align: 'right',
      render: (row) => {
        const owing = Number(row.balance) > 0 && ['pending', 'partially_paid'].includes(row.status);
        return (
          <ActionMenu
            ariaLabel={`Actions for ${row.invoice_number}`}
            items={[
              { label: 'View Invoice', icon: <MaterialSymbol name="visibility" size={18} />, disabled: busy('statement', row.uuid), onClick: () => onSheet({ kind: 'statement', uuid: row.uuid, action: 'view' }) },
              // This statement's own charge, payments and balance (KAN-2552), not the whole account's.
              { label: 'View Statement', icon: <MaterialSymbol name="description" size={18} />, disabled: busy('invoiceStatement', row.uuid), onClick: () => onSheet({ kind: 'invoiceStatement', uuid: row.uuid, action: 'view' }) },
              ...(Number(row.paid_amount) > 0
                ? [{ label: 'View Receipts', icon: <MaterialSymbol name="payments" size={18} />, disabled: busy('receipts', row.uuid), onClick: () => onSheet({ kind: 'receipts', uuid: row.uuid, action: 'view' }) }]
                : []),
              ...(owing
                ? [{ label: 'Make Payment', icon: <MaterialSymbol name="payments" size={18} />, onClick: () => navigate(`/patient/billing/pay/${row.uuid}`) }]
                : []),
            ]}
          />
        );
      },
    },
  ];

  if (isError) return <Typography sx={{ fontSize: 14, color: palette.negative.main }}>We couldn't load your statements. Please try again.</Typography>;
  return (
    <DataTable<InvoiceList>
      ariaLabel="Statements"
      columns={columns}
      rows={rows}
      getRowKey={(row) => row.uuid}
      loading={isLoading}
      maxRows={10}
      minWidth={980}
      footer={(
        <Paginator page={page} totalPages={Math.ceil(count / rowsPerPage)} totalRecord={count} defaultSize={rowsPerPage}
          onPageChange={(_, next) => goToPage(next)} onRecordsPerPageChange={setRowsPerPage} />
      )}
    />
  );
}

function Payments({ onSheet, busy, selected, onSelect }: TableProps & { selected: string[]; onSelect: (uuids: string[]) => void }) {
  const navigate = useNavigate();
  const { rows, count, isLoading, isError, page, rowsPerPage, goToPage, setRowsPerPage } = usePortalPayments();
  // Only a payment with a receipt has a PDF to make.
  const selectable = rows.filter((row) => !!row.receipt_number && row.status === 'succeeded').map((row) => row.uuid);
  const pageSelected = selectable.filter((id) => selected.includes(id));
  const columns: DataTableColumn<PortalPayment>[] = [
    {
      id: 'select', width: 48,
      label: (
        <CustomCheckbox aria-label="Select all payments on this page" disabled={!selectable.length}
          checked={!!selectable.length && pageSelected.length === selectable.length}
          indeterminate={pageSelected.length > 0 && pageSelected.length < selectable.length}
          onChange={(on) => onSelect(on ? [...new Set([...selected, ...selectable])] : selected.filter((id) => !selectable.includes(id)))} />
      ),
      render: (row) => (
        <CustomCheckbox aria-label={`Select ${row.receipt_number ?? 'payment'}`} disabled={!selectable.includes(row.uuid)}
          checked={selected.includes(row.uuid)}
          onChange={(on) => onSelect(on ? [...selected, row.uuid] : selected.filter((id) => id !== row.uuid))} />
      ),
    },
    { id: 'date', label: 'Process Date', width: 210, render: (row) => <Box component="span" sx={{ whiteSpace: 'nowrap' }}>{formatDateTime(row.received_at)}</Box> },
    { id: 'receipt', label: 'Receipt #', width: 160, render: (row) => row.receipt_number ?? '—' },
    { id: 'dos', label: 'Date of Service', width: 150, render: (row) => paymentApplied(row).serviceDates.map(formatDate).join(', ') || '—' },
    { id: 'type', label: 'Appointment Type', width: 190, cellSx: { maxWidth: 0 }, render: (row) => <TruncatedText text={paymentApplied(row).appointmentTypes.join(', ') || '—'} /> },
    {
      id: 'invoice', label: 'Invoice / Claim ID', width: 190, cellSx: { maxWidth: 0 },
      render: (row) => {
        const { invoices, claims } = paymentApplied(row);
        return <TruncatedText text={[...invoices, ...claims].join(', ') || '—'} />;
      },
    },
    { id: 'note', label: 'Note', width: 220, cellSx: { maxWidth: 0 }, render: (row) => <TruncatedText text={paymentNote(row) || '—'} /> },
    { id: 'method', label: 'Payment Method', width: 200, render: (row) => paymentModeOf(row) },
    { id: 'amount', label: 'Amount', width: 120, render: (row) => usd(row.amount) },
    { id: 'status', label: 'Status', width: 120, render: (row) => <PortalTag label={PAYMENT_STATUS[row.status].label} tone={PAYMENT_STATUS[row.status].tone} /> },
    {
      id: 'actions', label: 'Actions', width: 80, align: 'right',
      render: (row) => {
        // The invoices this payment went to, once each; more than one and the menu names them.
        const applied = [...new Map(row.allocations.filter((a) => !a.released_at).map((a) => [a.invoice, a])).values()];
        const named = (label: string, a: (typeof applied)[number]) => (applied.length > 1 ? `${label} · ${a.invoice_number}` : label);
        const hasReceipt = !!row.receipt_number && row.status === 'succeeded';
        return (
          <ActionMenu
            ariaLabel={`Actions for ${row.receipt_number ?? 'payment'}`}
            items={[
              ...applied.map((a) => ({
                label: named('View Invoice', a), icon: <MaterialSymbol name="visibility" size={18} />, disabled: busy('statement', a.invoice),
                onClick: () => onSheet({ kind: 'statement', uuid: a.invoice, action: 'view' }),
              })),
              ...applied.map((a) => ({
                label: named('View Statement', a), icon: <MaterialSymbol name="description" size={18} />, disabled: busy('invoiceStatement', a.invoice),
                onClick: () => onSheet({ kind: 'invoiceStatement', uuid: a.invoice, action: 'view' }),
              })),
              ...(hasReceipt ? [
                { label: 'View Receipt', icon: <MaterialSymbol name="payments" size={18} />, disabled: busy('receipt', row.uuid), onClick: () => onSheet({ kind: 'receipt', uuid: row.uuid, action: 'view' }) },
                { label: 'Download Receipt', icon: <MaterialSymbol name="download" size={18} />, disabled: busy('receipt', row.uuid), onClick: () => onSheet({ kind: 'receipt', uuid: row.uuid, action: 'download' }) },
              ] : []),
              // Only a bill this payment left owing.
              ...applied.filter((a) => Number(a.invoice_balance) > 0).map((a) => ({
                label: named('Make Payment', a), icon: <MaterialSymbol name="payments" size={18} />, onClick: () => navigate(`/patient/billing/pay/${a.invoice}`),
              })),
            ]}
          />
        );
      },
    },
  ];

  if (isError) return <Typography sx={{ fontSize: 14, color: palette.negative.main }}>We couldn't load your payments. Please try again.</Typography>;
  return (
    <DataTable<PortalPayment>
      ariaLabel="Payment history"
      columns={columns}
      rows={rows}
      getRowKey={(row) => row.uuid}
      loading={isLoading}
      maxRows={10}
      minWidth={1500}
      footer={(
        <Paginator page={page} totalPages={Math.ceil(count / rowsPerPage)} totalRecord={count} defaultSize={rowsPerPage}
          onPageChange={(_, next) => goToPage(next)} onRecordsPerPageChange={setRowsPerPage} />
      )}
    />
  );
}
