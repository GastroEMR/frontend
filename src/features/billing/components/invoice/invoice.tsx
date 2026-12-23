import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Box, Typography } from '@mui/material';
import { CustomButton, MaterialSymbol, PillTabs, type DataTableColumn } from '../../../../components/common';
import { formatDate } from '../../../../lib/formatters';
import type { InvoiceList } from '../../../../sdk/schemas';
import { palette } from '../../../../theme/palette';
import PermissionGate from '../../../auth/components/permission-gate';
import { useItemGate } from '../../../auth/hooks/use-permissions';
import { useProviderOptions } from '../../hooks/use-billing-lookups';
import { useInvoiceActions, useInvoiceDetail, useInvoicesTable } from '../../hooks/use-invoices';
import {
  AppointmentTypeCell, CareTypeCell, DotLabel, LinkText, MenuIcon, PatientCell, ProviderCell, RowActions, StatusChip,
} from '../billing-cells';
import { DASH, isFiltered, leftNumericCellSx, money, runWrite, toBillingPatient, type BillingFilters } from '../billing-format';
import BillingTable, { BillingTableHeader } from '../billing-table';
import type { BillingTabProps } from '../billing-tab-props';
import { BillingFilterButton, BillingSearch, BillingToolbar, type FilterSpec } from '../billing-toolbar';
import CollectPaymentDialog from '../payments/collect-payment-dialog';
import ReasonConfirm from '../payments/reason-confirm';
import WriteOffConfirm from '../payments/write-off-confirm';
import SendInvoiceConfirm from './send-invoice-confirm';
import InvoiceReceiptsPrint from '../payments/invoice-receipts-print';
import type { SheetAction } from '../payments/print-sheet';
import CollectionReceiptDialog from '../payments/collection-receipt-dialog';
import ReceiptDialog from '../payments/receipt-dialog';
import { useStripeReturn } from '../../hooks/use-stripe-return';
import {
  AWAITING_EOB, AWAITING_EOB_TONE, canCollect, INVOICE_STATUS_LABEL, INVOICE_STATUS_TONE, INVOICE_TYPE_COLOR, INVOICE_TYPE_LABEL, isClosed, isEditable, latestPayment,
} from './invoice-data';
import InvoicePrint from './invoice-print';
import ConsolidatedInvoiceDialog from './consolidated-invoice-dialog';
import PaperClaimDialog from '../claims/paper-claim/paper-claim-dialog';

// Written off reads as Paid (KAN-2497), so the Paid chip lists both.
const CHIPS = [
  { value: 'all', label: 'All' },
  { value: 'pending', label: INVOICE_STATUS_LABEL.pending },
  { value: 'partially_paid', label: INVOICE_STATUS_LABEL.partially_paid },
  { value: 'paid,written_off', label: INVOICE_STATUS_LABEL.paid },
  { value: 'cancelled', label: INVOICE_STATUS_LABEL.cancelled },
];

const PERIODS = [
  { key: '30', value: 'Last 30 days' },
  { key: '90', value: 'Last 90 days' },
  { key: '365', value: 'Last 12 months' },
];

type Confirm = { kind: 'cancel' | 'writeOff' | 'send'; invoice: InvoiceList };

/**
 * Invoice — the patient's own bill. Total, Payment and Due sit side by side so
 * Total − Payment = Due can be checked at a glance. Another tab opens one
 * invoice here with `?tab=invoice&invoice=<uuid>`.
 */
export default function InvoiceTab({ actionsEl, success, error }: BillingTabProps) {
  const navigate = useNavigate();
  const [chip, setChip] = useState('all');
  const [search, setSearch] = useState('');
  const [filters, setFilters] = useState<BillingFilters>({});
  const [collecting, setCollecting] = useState<InvoiceList | null>(null);
  const [receipt, setReceipt] = useState<string | null>(null);
  const [collected, setCollected] = useState<string | null>(null);
  const [receiptOf, setReceiptOf] = useState<string | null>(null);
  const [printing, setPrinting] = useState<{ uuid: string; action: SheetAction } | null>(null);
  // View Receipt and Download Receipts: every payment on the invoice in one receipt, with the total paid.
  const [receiptsOf, setReceiptsOf] = useState<{ uuid: string; action: SheetAction } | null>(null);
  const [confirm, setConfirm] = useState<Confirm | null>(null);
  const [consolidated, setConsolidated] = useState(false);
  // An Out of Network invoice's CMS-1500 / UB-04: the claim form the patient sends their insurer themselves.
  const [paperForm, setPaperForm] = useState<{ uuid: string; form: 'cms1500' | 'ub04'; number: string } | null>(null);
  const [params, setParams] = useSearchParams();
  const table = useInvoicesTable(chip, search, filters);
  const actions = useInvoiceActions();
  const providers = useProviderOptions();
  const gate = useItemGate();

  // A deep link to one invoice opens its page; Stripe's return (`stripe_payment`) stays here to confirm the charge.
  const linked = params.get('invoice');
  const stripeReturning = params.has('stripe_payment');
  useEffect(() => {
    if (linked && !stripeReturning) navigate(`/billing/invoices/${linked}`, { replace: true });
  }, [linked, stripeReturning, navigate]);
  const view = (uuid: string) => navigate(`/billing/invoices/${uuid}`);

  const stripeReturn = useStripeReturn(params, setParams, { success, error, onPaid: setReceiptOf });

  // Back from Stripe: the invoice's newest standing allocation names the payment just made.
  const receiptInvoice = useInvoiceDetail(receiptOf);
  const receiptUuid = receipt ?? (receiptInvoice.invoice ? latestPayment(receiptInvoice.invoice) : null);

  const filterSpecs: FilterSpec[] = [
    { key: 'invoiceType', label: 'Invoice type', options: Object.entries(INVOICE_TYPE_LABEL).map(([key, value]) => ({ key, value })) },
    { key: 'provider', label: 'Provider', options: providers.options },
    { key: 'payer', label: 'Payer', options: 'payers' },
    { key: 'period', label: 'Invoice date', options: PERIODS },
  ];

  // Only from Send Invoice's confirm, which names the recipient first: a sent mail cannot be called back.
  const send = (r: InvoiceList) => runWrite(async () => {
    await actions.send.mutateAsync({ uuid: r.uuid, data: { kind: 'invoice' } });
    setConfirm(null);
    return `Invoice ${r.invoice_number ?? ''} sent to ${r.patient.name}.`;
  }, success, error);

  const columns: DataTableColumn<InvoiceList>[] = [
    { id: 'id', label: 'Invoice ID', width: 130, render: (r) => <LinkText onClick={() => view(r.uuid)}>#{r.invoice_number ?? DASH}</LinkText> },
    { id: 'invoiceDate', label: 'Invoice Date', width: 130, render: (r) => formatDate(r.invoice_date) },
    { id: 'patient', label: 'Patient Name', width: 210, render: (r) => <PatientCell patient={toBillingPatient(r.patient)} /> },
    { id: 'careType', label: 'Care Type', width: 130, render: (r) => (r.care_type ? <CareTypeCell careType={r.care_type} /> : DASH) },
    {
      id: 'type', label: 'Appointment Type', width: 220, cellSx: { maxWidth: 0 },
      render: (r) => (r.appointment_type?.name ? <AppointmentTypeCell type={r.appointment_type} /> : DASH),
    },
    { id: 'dos', label: 'Date of Service', width: 140, render: (r) => formatDate(r.service_date) },
    { id: 'provider', label: 'Rendering Provider', width: 170, render: (r) => (r.provider ? <ProviderCell provider={r.provider} /> : DASH) },
    {
      id: 'invoiceType', label: 'Invoice Type', width: 200,
      render: (r) => { const label = INVOICE_TYPE_LABEL[r.invoice_type]; return <DotLabel label={label} color={INVOICE_TYPE_COLOR[label]} />; },
    },
    { id: 'total', label: 'Total Amount ($)', width: 150, cellSx: leftNumericCellSx, render: (r) => money(r.total) },
    { id: 'payment', label: 'Payments ($)', width: 130, cellSx: leftNumericCellSx, render: (r) => money(r.paid_amount) },
    { id: 'writtenOff', label: 'Written Off Amount ($)', width: 190, cellSx: leftNumericCellSx, render: (r) => money(r.written_off_amount) },
    {
      id: 'due', label: 'Due ($)', width: 100, cellSx: leftNumericCellSx,
      // A zero stays a plain 0.00 — on this column it is the good news, and it has to read as an amount.
      render: (r) => <Box component="span" sx={Number(r.balance) > 0 ? { fontWeight: 500, color: palette.negative.main } : undefined}>{money(r.balance)}</Box>,
    },
    {
      id: 'status', label: 'Status', width: 150,
      // A split visit waiting on its EOB says so rather than "Paid" / "Partially Paid".
      render: (r) => (r.awaiting_eob && r.status !== 'cancelled'
        ? <StatusChip label={AWAITING_EOB} tones={AWAITING_EOB_TONE} />
        : <StatusChip label={INVOICE_STATUS_LABEL[r.status]} tones={INVOICE_STATUS_TONE} />),
    },
    {
      id: 'actions', label: 'Actions', width: 90, align: 'right',
      render: (r) => (
        <RowActions
          label="View Invoice"
          icon="visibility"
          onClick={() => view(r.uuid)}
          menu={[
            { label: 'View Invoice', icon: <MenuIcon name="visibility" />, onClick: () => view(r.uuid) },
            gate({ label: 'Edit Invoice', icon: <MenuIcon name="edit" />, onClick: () => navigate(`/billing/invoices/${r.uuid}/edit`), disabled: !isEditable(r) }, 'billing.add_invoice'),
            { label: 'Print Invoice', icon: <MenuIcon name="print" />, onClick: () => setPrinting({ uuid: r.uuid, action: 'print' }), disabled: printing !== null },
            { label: 'Download Invoice', icon: <MenuIcon name="download" />, onClick: () => setPrinting({ uuid: r.uuid, action: 'download' }), disabled: printing !== null },
            gate({ label: 'Send Invoice', icon: <MenuIcon name="mail" />, onClick: () => setConfirm({ kind: 'send', invoice: r }), disabled: r.status === 'cancelled' || actions.send.isPending }, 'billing.send_invoice'),
            { label: 'View Receipt', icon: <MenuIcon name="description" />, onClick: () => setReceiptsOf({ uuid: r.uuid, action: 'view' }), disabled: Number(r.paid_amount) === 0 || receiptsOf !== null },
            { label: 'Download Receipts', icon: <MenuIcon name="download" />, onClick: () => setReceiptsOf({ uuid: r.uuid, action: 'download' }), disabled: Number(r.paid_amount) === 0 || receiptsOf !== null },
            ...(r.invoice_type === 'out_of_network' ? [
              gate({ label: 'Print CMS-1500', icon: <MenuIcon name="print" />, onClick: () => setPaperForm({ uuid: r.uuid, form: 'cms1500', number: r.invoice_number ?? '' }) }, 'billing.generate_paper_claim'),
              // The facility form only for a visit the ASC billed.
              ...(r.practice === 'ASC' ? [gate({ label: 'Print UB-04', icon: <MenuIcon name="print" />, onClick: () => setPaperForm({ uuid: r.uuid, form: 'ub04', number: r.invoice_number ?? '' }) }, 'billing.generate_paper_claim')] : []),
            ] : []),
            gate({ label: 'Collect Payment', icon: <MenuIcon name="payments" />, onClick: () => setCollecting(r), disabled: !canCollect(r) }, 'billing.collect_payment'),
            gate({ label: 'Write Off', icon: <MenuIcon name="remove" />, onClick: () => setConfirm({ kind: 'writeOff', invoice: r }), disabled: !canCollect(r) }, 'billing.write_off_balance'),
            ...(r.status === 'paid' ? [] : [gate({ label: 'Cancel Invoice', icon: <MenuIcon name="close" />, color: palette.negative.main, onClick: () => setConfirm({ kind: 'cancel', invoice: r }), disabled: isClosed(r) }, 'billing.add_invoice')]),
          ]}
        />
      ),
    },
  ];

  return (
    <>
      <BillingToolbar el={actionsEl}>
        <BillingSearch onSearch={setSearch} placeholder="Search invoice or patient" />
        <BillingFilterButton specs={filterSpecs} value={filters} onChange={setFilters} iconOnly />
        <CustomButton variant="outline" icon={<MaterialSymbol name="description" size={16} />} onClick={() => setConsolidated(true)}>Consolidated Invoice</CustomButton>
        <PermissionGate permission="billing.add_invoice">
          <CustomButton icon={<MaterialSymbol name="add" size={16} />} onClick={() => navigate('/billing/invoices/new')}>Add Invoice</CustomButton>
        </PermissionGate>
      </BillingToolbar>
      {consolidated && <ConsolidatedInvoiceDialog onClose={() => setConsolidated(false)} success={success} error={error} />}
      {stripeReturn.confirming && (
        <Typography role="status" sx={{ fontSize: 13, color: palette.text.secondary, mb: 1 }}>
          Confirming the card payment with Stripe… the receipt opens as soon as Stripe confirms it.
        </Typography>
      )}
      <BillingTable<InvoiceList>
        ariaLabel="Invoices"
        columns={columns}
        rows={table.rows}
        getRowKey={(r) => r.uuid}
        minWidth={1840}
        header={<BillingTableHeader left={<PillTabs value={chip} options={CHIPS} onChange={setChip} ariaLabel="Invoice status" variant="segmented" />} />}
        searched={search.trim() !== ''}
        filtered={isFiltered(filters)}
        paging={table.paging}
        loading={table.isLoading}
        error={table.isError}
      />

      {collecting && (
        <CollectPaymentDialog
          onClose={() => setCollecting(null)}
          patient={{ uuid: collecting.patient.uuid, name: collecting.patient.name, mrn: collecting.patient.mrn }}
          invoice={{ uuid: collecting.uuid, invoice_number: collecting.invoice_number, balance: collecting.balance, invoice_type: collecting.invoice_type }}
          onPaid={(collected) => {
            success(`${money(collected.total, { symbol: true })} collected — receipt ${collected.receipt_number ?? ''}.`);
            setCollected(collected.uuid);
          }}
          onSent={success}
          onStripePaid={(receiptUuid) => {
            success('Card charged through Stripe — the receipt is ready.');
            if (receiptUuid) setReceipt(receiptUuid);
          }}
        />
      )}
      {receiptsOf && (
        <InvoiceReceiptsPrint
          key={`${receiptsOf.uuid}-${receiptsOf.action}`}
          uuid={receiptsOf.uuid}
          action={receiptsOf.action}
          onDone={(ok) => {
            setReceiptsOf(null);
            if (!ok) error('Could not generate the PDF. Please try again.');
          }}
        />
      )}
      <ReceiptDialog uuid={receiptUuid} onClose={() => { setReceipt(null); setReceiptOf(null); }} onError={error} />
      <CollectionReceiptDialog uuid={collected} onClose={() => setCollected(null)} onError={error} />
      {printing && (
        <InvoicePrint
          uuid={printing.uuid}
          action={printing.action}
          onDone={(ok) => {
            setPrinting(null);
            if (!ok) error('Could not generate the PDF. Please try again.');
          }}
        />
      )}
      {confirm?.kind === 'cancel' && (
        <ReasonConfirm
          title="Cancel Invoice?"
          label="Reason"
          confirmLabel="Cancel Invoice"
          destructive
          message={(
            <>
              Invoice <strong>{confirm.invoice.invoice_number}</strong> for {confirm.invoice.patient.name} will be cancelled and its{' '}
              {money(confirm.invoice.balance, { symbol: true })} balance no longer chased.
              {Number(confirm.invoice.paid_amount) > 0 && ` The ${money(confirm.invoice.paid_amount, { symbol: true })} already paid becomes the patient's credit — it is not refunded.`}
            </>
          )}
          onConfirm={async (reason) => {
            await actions.cancel.mutateAsync({ uuid: confirm.invoice.uuid, data: { reason } });
            success(`Invoice ${confirm.invoice.invoice_number ?? ''} cancelled.`);
          }}
          onClose={() => setConfirm(null)}
        />
      )}
      {confirm?.kind === 'writeOff' && (
        <WriteOffConfirm
          number={confirm.invoice.invoice_number ?? ''}
          amount={confirm.invoice.balance}
          onWriteOff={async (reason) => {
            await actions.writeOff.mutateAsync({ uuid: confirm.invoice.uuid, data: { reason } });
            success(`${money(confirm.invoice.balance, { symbol: true })} written off on ${confirm.invoice.invoice_number ?? 'the invoice'}.`);
          }}
          onClose={() => setConfirm(null)}
        />
      )}
      {confirm?.kind === 'send' && (
        <SendInvoiceConfirm
          invoice={confirm.invoice}
          sending={actions.send.isPending}
          onSend={() => void send(confirm.invoice)}
          onClose={() => setConfirm(null)}
        />
      )}
      {paperForm && (
        <PaperClaimDialog
          claims={[{ uuid: paperForm.uuid, form: paperForm.form, source: 'invoice' }]}
          title={`${paperForm.form === 'ub04' ? 'UB-04' : 'CMS-1500'} for the patient — ${paperForm.number}`}
          fileName={`${paperForm.number || 'invoice'}-${paperForm.form}`}
          onClose={() => setPaperForm(null)}
        />
      )}
    </>
  );
}
