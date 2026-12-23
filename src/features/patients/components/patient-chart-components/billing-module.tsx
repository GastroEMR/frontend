import { useState } from 'react';
import { Box } from '@mui/material';
import { useNavigate, useParams } from 'react-router-dom';
import DescriptionOutlinedIcon from '@mui/icons-material/DescriptionOutlined';
import PaymentsOutlinedIcon from '@mui/icons-material/PaymentsOutlined';
import FileDownloadOutlinedIcon from '@mui/icons-material/FileDownloadOutlined';
import PrintOutlinedIcon from '@mui/icons-material/PrintOutlined';
import ReceiptLongOutlinedIcon from '@mui/icons-material/ReceiptLongOutlined';
import VisibilityOutlinedIcon from '@mui/icons-material/VisibilityOutlined';
import {
  ACTIONS_COLUMN_WIDTH, CustomButton, CustomDialog, DataTable, MaterialSymbol, Paginator, PillTabs, StatTiles,
  type DataTableColumn, type StatTile,
} from '../../../../components/common';
import { ActionMenu, type ActionMenuItem } from '../../../../components/common/action-menu';
import { useSnackbar } from '../../../../hooks/use-snackbar';
import { formatDate, formatDateTime } from '../../../../lib/formatters';
import type { ChartLedgerEntry, ClaimList, GEstimate, InvoiceList, Payment } from '../../../../sdk/schemas';
// Visit Payments is off (see `BILLING_TABS`):
// import type { EncounterPayment, EncounterPaymentLine } from '../../../../sdk/schemas';
import { useCan } from '../../../auth/hooks/use-permissions';
import {
  AppointmentTypeCell, AWAITING_EOB, AWAITING_EOB_TONE, canCollect, CollectPaymentDialog, DotLabel, InvoiceReceiptsPrint, CLAIM_STATUS_LABEL, CLAIM_STATUS_TONE, DASH,
  INVOICE_STATUS_LABEL, INVOICE_STATUS_TONE, INVOICE_TYPE_COLOR, INVOICE_TYPE_LABEL, InvoicePrint, LedgerPrint, VisitLedgerPrint, leftNumericCellSx, money, PAYMENT_METHOD_LABEL,
  CollectionReceiptDialog, PAYMENT_REASON_LABEL, ProviderCell, ReceiptDialog, StatusChip, visitLedgerKey, type BackToState,
  isMemo,
  ledgerKindOf,
  summaryWallet,
  walletOf,
} from '../../../billing';
import { GEstimatePreview } from '../../../schedule';
import type { ChipTone } from '../../../settings';
import { BILLING_TABS, type BillingTab } from '../../constants/patient-chart-constants';
import { useChartPage } from '../../hooks/use-chart-page';
import {
  isHeldVisitCopay, paymentVisits, usePatientBillingSummary, usePatientClaims, usePatientEstimates, usePatientInvoices, usePatientLedger, usePatientPayments,
  usePatientVisitLedgers,
} from '../../hooks/use-patient-billing';
// Visit Payments is off (see `BILLING_TABS`):
// import { usePatientEncounterPayments } from '../../hooks/use-patient-billing';
import type { ChartPatient } from '../../types';
import { Clip, ModuleFrame } from './chart-primitives';
import LedgerVisits from './ledger-visits';
import RefundEntriesDialog from './refund-entries-dialog';
import { chartTableSx } from './patient-chart-styles';

const LEDGER_TONE: Record<string, ChipTone> = {
  Charge: 'neutral', Payment: 'positive', Adjustment: 'informative', Refund: 'warning', Credited: 'informative',
  'Wallet Added': 'informative', 'Wallet Payment': 'positive', 'Wallet Return': 'warning',
  Claim: 'neutral', 'Insurance Payment': 'positive', 'ERA Write-off': 'informative',
};
const PAYMENT_STATUS_TONE: Record<string, ChipTone> = { Paid: 'positive', Processing: 'warning', Failed: 'negative', Refunded: 'neutral' };
// The patient portal's words for the same statuses (`patient-portal/billing/utils/billing-labels.ts`).
const PAYMENT_STATUS_LABEL: Record<Payment['status'], string> = { succeeded: 'Paid', pending: 'Processing', failed: 'Failed', refunded: 'Refunded' };

// Visit Payments is off (see `BILLING_TABS`):
// const SOURCE_LABEL: Record<EncounterPaymentLine['source'], string> = { insurance: 'Insurance', self_pay: 'Self Pay' };
// const SOURCE_TONE: Record<string, ChipTone> = { Insurance: 'informative', 'Self Pay': 'positive' };

const amount = (value: string) => (Number(value) ? money(value) : DASH);
/** A ledger row's wallet movement: +in, −out; a memo row (a copay credited, already counted) in brackets. */
const walletCell = (entry: ChartLedgerEntry) => {
  const value = walletOf(entry);
  if (!value) return DASH;
  const shown = `${value > 0 ? '+' : '−'}${money(Math.abs(value).toFixed(2))}`;
  return isMemo(entry) ? `(${shown})` : shown;
};
const TABS = BILLING_TABS.map((t) => t.value) as readonly string[];

type Sheet = 'print' | 'download';
const VERB: Record<Sheet, string> = { print: 'printed', download: 'downloaded' };

/**
 * Billing (KAN-728): the patient's account at a glance, then the ledger, invoices, claims, payments and
 * saved estimates — read-only, on the chart's own code. An invoice or claim opens in Billing for a role
 * that may read it there, and its Back returns here; the ledger, invoices, receipts and estimates download and print. The tab lives in the URL (`/patients/<uuid>/billing/claims`).
 */
export default function BillingModule({ patient }: { patient: ChartPatient }) {
  const navigate = useNavigate();
  const param = useParams<{ tab: string }>().tab ?? '';
  const tab = (TABS.includes(param) ? param : 'ledger') as BillingTab;
  const { showError, snackbar } = useSnackbar();
  const canOpenInvoice = useCan('billing.view_invoices');
  const canOpenClaim = useCan('billing.view_claims');
  const canPay = useCan('billing.collect_payment');
  // const canOpenRemit = useCan('billing.view_remits');  // Visit Payments is off
  const [viewing, setViewing] = useState<GEstimate | null>(null);
  const [receipt, setReceipt] = useState<string | null>(null);
  const [collected, setCollected] = useState<string | null>(null);
  // const [paymentsOf, setPaymentsOf] = useState<EncounterPayment | null>(null);  // Visit Payments is off
  const [ledgerSheet, setLedgerSheet] = useState<Sheet | null>(null);
  // The ledger by appointment: the visits ticked, and the ones being printed or saved (each on its own page).
  const [pickedVisits, setPickedVisits] = useState<string[]>([]);
  const [visitSheet, setVisitSheet] = useState<{ keys: string[]; action: Sheet } | null>(null);
  const [receiptsOf, setReceiptsOf] = useState<string | null>(null);
  const [refundsOpen, setRefundsOpen] = useState(false);
  const [paying, setPaying] = useState<InvoiceList | null>(null);
  const [invoiceSheet, setInvoiceSheet] = useState<{ uuid: string; action: Sheet } | null>(null);
  // Back on the invoice or claim page returns here, to this tab.
  const backState: BackToState = { backTo: `/patients/${patient.uuid}/billing/${tab}` };
  const openInvoice = (uuid: string) => navigate(`/billing/invoices/${uuid}`, { state: backState });
  // const openRemit = (uuid: string) => navigate(`/billing/remits/${uuid}`, { state: backState });  // Visit Payments is off
  const openClaim = (uuid: string) => navigate(`/billing/claims/${uuid}`, { state: backState });
  const sheetDone = (what: string, action: Sheet, close: () => void) => (ok: boolean) => {
    close();
    if (!ok) showError(`The ${what} could not be ${VERB[action]}. Please try again.`);
  };
  const menu = (label: string, items: (ActionMenuItem | false)[]) => (
    <ActionMenu ariaLabel={label} items={items.filter(Boolean) as ActionMenuItem[]} />
  );
  const sheetItems = (onPick: (action: Sheet) => void, busy: boolean): ActionMenuItem[] => [
    { label: 'Download PDF', icon: <FileDownloadOutlinedIcon />, onClick: () => onPick('download'), disabled: busy },
    { label: 'Print', icon: <PrintOutlinedIcon />, onClick: () => onPick('print'), disabled: busy },
  ];

  const ledger = usePatientLedger(patient.uuid);
  const paging = useChartPage(tab);
  const visitLedgers = usePatientVisitLedgers(patient.uuid, tab === 'ledger');
  // const encounters = usePatientEncounterPayments(patient.uuid, tab === 'visit-payments');  // Visit Payments is off
  const invoices = usePatientInvoices(patient.uuid, paging.params, tab === 'invoices');
  const claims = usePatientClaims(patient.uuid, paging.params, tab === 'claims');
  const payments = usePatientPayments(patient.uuid, paging.params, tab === 'payments');
  const estimates = usePatientEstimates(patient.uuid, paging.params, tab === 'estimates');

  // The Ledger tab's Download / Print: the ticked visits when there are any, else the whole ledger.
  const sheetBusy = visitSheet?.action ?? ledgerSheet;
  const sheet = (action: Sheet) => (pickedVisits.length ? setVisitSheet({ keys: pickedVisits, action }) : setLedgerSheet(action));

  const summary = ledger.summary;
  const balance = Number(summary?.balance ?? 0);
  const { totals, isLoading: totalsLoading } = usePatientBillingSummary(patient.uuid, tab === 'invoices' || tab === 'claims' || tab === 'payments');
  const usd = (value: string | undefined) => money(value ?? '0', { symbol: true });
  const counted = (count: number | undefined, one: string) => (count === undefined ? undefined : `${count} ${one}${count === 1 ? '' : 's'}`);
  const invoiceDue = Number(totals?.invoices.balance ?? 0);
  // Each tab's own figures, over all of the patient's rows (the lists are paged). Estimates has none: an estimate
  // is a quote, not money on the account.
  const TILES: Record<BillingTab, StatTile[]> = {
    ledger: [
      { label: 'Total Charges', value: usd(summary?.total_charges), icon: 'attach_money', tone: 'neutral' },
      { label: 'Insurance Paid', value: usd(summary?.insurance_paid), icon: 'payments', tone: 'info', meta: 'Posted ERAs' },
      { label: 'Patient Paid', value: usd(summary?.patient_paid), icon: 'payments', tone: 'brand', meta: 'Net of refunds' },
      { label: 'Adjustments', value: usd(summary?.total_adjustments), icon: 'sell', tone: 'info', meta: 'Write-offs, incl. contractual' },
      { label: 'Balance Due', value: usd(summary?.balance), icon: balance > 0 ? 'warning' : 'check_circle', tone: balance > 0 ? 'critical' : 'brand' },
      // Paid and not yet applied (a check-in copay, a payment over what was owed): any invoice may be paid from it.
      { label: 'Wallet', value: usd(String(summaryWallet(summary))), icon: 'payments', tone: 'brand', meta: 'Paid, not yet applied' },
    ],
    invoices: [
      { label: 'Total Invoiced', value: usd(totals?.invoices.total), icon: 'attach_money', tone: 'neutral', meta: counted(totals?.invoices.count, 'invoice') },
      { label: 'Payments', value: usd(totals?.invoices.paid), icon: 'payments', tone: 'brand' },
      { label: 'Written Off', value: usd(totals?.invoices.written_off), icon: 'sell', tone: 'info' },
      { label: 'Due', value: usd(totals?.invoices.balance), icon: invoiceDue > 0 ? 'warning' : 'check_circle', tone: invoiceDue > 0 ? 'critical' : 'brand' },
    ],
    claims: [
      // Per visit (`chart_summary`): a secondary bills what the primary left, so its charge is not added again.
      { label: 'Total Charge', value: usd(totals?.claims.total_charge), icon: 'attach_money', tone: 'neutral', meta: counted(totals?.claims.count, 'claim') },
      { label: 'Insurance Paid', value: usd(totals?.claims.insurance_paid), icon: 'payments', tone: 'brand', meta: 'Every payer' },
      { label: 'Adjusted', value: usd(totals?.claims.adjusted), icon: 'sell', tone: 'info', meta: 'Incl. patient share written off' },
      { label: 'Patient Responsibility', value: usd(totals?.claims.patient_responsibility), icon: 'person', tone: 'neutral', meta: 'Left by the last payer' },
    ],
    payments: [
      { label: 'Payments Received', value: usd(totals?.payments.total), icon: 'payments', tone: 'brand', meta: counted(totals?.payments.count, 'payment') },
      {
        label: 'Refunded', value: usd(totals?.payments.refunded), icon: 'sell', tone: 'info',
        // Its "i" lists the refunds behind the figure; always shown, the dialog says when there are none.
        info: { label: 'Show refund entries', onClick: () => setRefundsOpen(true) },
      },
      { label: 'Credit on File', value: usd(totals?.payments.credit), icon: 'check_circle', tone: 'neutral', meta: 'Not yet applied to an invoice' },
    ],
    estimates: [],
  };
  const tiles = TILES[tab];

  const ledgerColumns: DataTableColumn<ChartLedgerEntry>[] = [
    { id: 'date', label: 'Date', width: 120, render: (r) => formatDate(r.date) },
    { id: 'kind', label: 'Type', width: 170, render: (r) => <StatusChip label={ledgerKindOf(r)} tones={LEDGER_TONE} /> },
    { id: 'description', label: 'Description', render: (r) => <Clip text={r.description} maxWidth={320} /> },
    { id: 'reference', label: 'Reference', width: 160, render: (r) => r.reference || DASH },
    { id: 'charge', label: 'Charges ($)', width: 130, cellSx: leftNumericCellSx, render: (r) => amount(r.charge) },
    { id: 'credit', label: 'Credits ($)', width: 130, cellSx: leftNumericCellSx, render: (r) => amount(r.credit) },
    // What the row put in (+) or took out of (−) the wallet; a memo row (a copay credited) shows its amount in brackets.
    { id: 'wallet', label: 'Wallet ($)', width: 130, cellSx: leftNumericCellSx, render: (r) => walletCell(r) },
    // What is still owed after the row; credit is in the Wallet column, so this never reads Debit / Credit.
    { id: 'balance', label: 'Due Balance ($)', width: 170, cellSx: leftNumericCellSx, render: (r) => money(r.balance) },
  ];

  // Visit Payments is off (see `BILLING_TABS`): its columns, kept for when the tab comes back.
  // const visitColumns: DataTableColumn<EncounterPayment>[] = [
  //   { id: 'dos', label: 'Date of Service', width: 140, render: (r) => formatDate(r.service_date) },
  //   { id: 'type', label: 'Visit', render: (r) => <Clip text={r.appointment_type?.name || DASH} maxWidth={220} /> },
  //   { id: 'provider', label: 'Provider', render: (r) => <Clip text={r.provider || DASH} maxWidth={220} /> },
  //   { id: 'total', label: 'Total Amount ($)', width: 150, align: 'right', cellSx: numericCellSx, render: (r) => money(r.total) },
  //   { id: 'paid', label: 'Paid ($)', width: 120, align: 'right', cellSx: numericCellSx, render: (r) => money(r.paid) },
  //   { id: 'due', label: 'Due ($)', width: 120, align: 'right', cellSx: numericCellSx, render: (r) => money(r.due) },
  //   { id: 'writtenOff', label: 'Written Off ($)', width: 140, align: 'right', cellSx: numericCellSx, render: (r) => money(r.written_off) },
  //   {
  //     id: 'actions', label: '', align: 'right', width: ACTIONS_COLUMN_WIDTH,
  //     render: (r) => menu('Visit payment actions', [
  //       r.payments.length > 0 && { label: 'View Receipt', icon: <ReceiptLongOutlinedIcon />, onClick: () => setPaymentsOf(r) },
  //       !!r.invoice && r.payments.length > 0 && { label: 'Download Receipts', icon: <FileDownloadOutlinedIcon />, onClick: () => setReceiptsOf(r.invoice), disabled: receiptsOf !== null },
  //       !!r.invoice && canOpenInvoice && { label: 'View Invoice', icon: <VisibilityOutlinedIcon />, onClick: () => openInvoice(r.invoice as string) },
  //       !!r.claim && canOpenClaim && { label: 'View Claim', icon: <VisibilityOutlinedIcon />, onClick: () => openClaim(r.claim as string) },
  //       !!r.remittance && canOpenRemit && { label: 'View Remit (ERA)', icon: <ReceiptLongOutlinedIcon />, onClick: () => openRemit(r.remittance as string) },
  //     ]),
  //   },
  // ];
  //
  // // View Receipt: every payment of the one visit, insurance and self pay.
  // const visitPaymentColumns: DataTableColumn<EncounterPaymentLine>[] = [
  //   { id: 'received', label: 'Received', width: 180, render: (r) => formatDateTime(r.received_at) },
  //   { id: 'source', label: 'Paid By', width: 120, render: (r) => <StatusChip label={SOURCE_LABEL[r.source]} tones={SOURCE_TONE} /> },
  //   { id: 'payer', label: 'Payer', render: (r) => <Clip text={r.payer || DASH} maxWidth={180} /> },
  //   { id: 'method', label: 'Payment Method', width: 140, render: (r) => r.method || DASH },
  //   { id: 'reference', label: 'Receipt / Cheque #', width: 170, render: (r) => r.reference || DASH },
  //   { id: 'amount', label: 'Amount ($)', width: 120, align: 'right', cellSx: numericCellSx, render: (r) => money(r.amount) },
  //   {
  //     id: 'actions', label: '', align: 'right', width: ACTIONS_COLUMN_WIDTH,
  //     render: (r) => menu('Payment actions', [
  //       !!r.payment && { label: 'View Receipt', icon: <ReceiptLongOutlinedIcon />, onClick: () => setReceipt(r.payment) },
  //       !!r.remittance && canOpenRemit && { label: 'View Remit (ERA)', icon: <ReceiptLongOutlinedIcon />, onClick: () => openRemit(r.remittance as string) },
  //     ]),
  //   },
  // ];

  // Billing > Invoice's columns (KAN-2485), less Patient Name — the chart is already one patient's.
  const invoiceColumns: DataTableColumn<InvoiceList>[] = [
    { id: 'id', label: 'Invoice ID', width: 130, render: (r) => r.invoice_number ?? DASH },
    { id: 'date', label: 'Invoice Date', width: 130, render: (r) => formatDate(r.invoice_date) },
    {
      id: 'apptType', label: 'Appointment Type', width: 220, cellSx: { maxWidth: 0 },
      render: (r) => (r.appointment_type?.name ? <AppointmentTypeCell type={r.appointment_type} /> : DASH),
    },
    { id: 'dos', label: 'Date of Service', width: 140, render: (r) => formatDate(r.service_date) },
    { id: 'provider', label: 'Rendering Provider', width: 170, render: (r) => (r.provider ? <ProviderCell provider={r.provider} /> : DASH) },
    {
      id: 'type', label: 'Invoice Type', width: 200,
      render: (r) => { const label = INVOICE_TYPE_LABEL[r.invoice_type]; return <DotLabel label={label} color={INVOICE_TYPE_COLOR[label]} />; },
    },
    { id: 'total', label: 'Total Amount ($)', width: 150, cellSx: leftNumericCellSx, render: (r) => money(r.total) },
    { id: 'paid', label: 'Payments ($)', width: 130, cellSx: leftNumericCellSx, render: (r) => money(r.paid_amount) },
    { id: 'writtenOff', label: 'Written Off Amount ($)', width: 190, cellSx: leftNumericCellSx, render: (r) => money(r.written_off_amount) },
    { id: 'due', label: 'Due ($)', width: 110, cellSx: leftNumericCellSx, render: (r) => money(r.balance) },
    {
      id: 'status', label: 'Status', width: 150,
      render: (r) => (r.awaiting_eob && r.status !== 'cancelled'
        ? <StatusChip label={AWAITING_EOB} tones={AWAITING_EOB_TONE} />
        : <StatusChip label={INVOICE_STATUS_LABEL[r.status]} tones={INVOICE_STATUS_TONE} />),
    },
    {
      id: 'actions', label: '', align: 'right', width: ACTIONS_COLUMN_WIDTH,
      render: (r) => menu('Invoice actions', [
        canOpenInvoice && { label: 'View Invoice', icon: <VisibilityOutlinedIcon />, onClick: () => openInvoice(r.uuid) },
        ...sheetItems((action) => setInvoiceSheet({ uuid: r.uuid, action }), !!invoiceSheet),
        // The account's statement is the ledger sheet.
        { label: 'View Statement', icon: <DescriptionOutlinedIcon />, onClick: () => setLedgerSheet('print'), disabled: !ledger.entries.length || ledgerSheet !== null },
        { label: 'View Receipts', icon: <ReceiptLongOutlinedIcon />, onClick: () => setReceiptsOf(r.uuid), disabled: Number(r.paid_amount) === 0 || receiptsOf !== null },
        canPay && { label: 'Make Payment', icon: <PaymentsOutlinedIcon />, onClick: () => setPaying(r), disabled: !canCollect(r) },
      ]),
    },
  ];

  const claimColumns: DataTableColumn<ClaimList>[] = [
    { id: 'id', label: 'Claim ID', width: 130, render: (r) => r.claim_number ?? DASH },
    { id: 'dos', label: 'DOS', width: 120, render: (r) => formatDate(r.service_date) },
    { id: 'payer', label: 'Payer', render: (r) => <Clip text={r.payer_name || DASH} maxWidth={220} /> },
    { id: 'provider', label: 'Rendering Provider', render: (r) => <Clip text={r.rendering_provider_name || DASH} maxWidth={200} /> },
    { id: 'kind', label: 'Form', width: 110, render: (r) => (r.kind === 'facility' ? 'UB-04' : 'CMS-1500') },
    { id: 'charge', label: 'Total Charge ($)', width: 150, cellSx: leftNumericCellSx, render: (r) => money(r.total_charge) },
    { id: 'paid', label: 'Insurance Paid ($)', width: 150, cellSx: leftNumericCellSx, render: (r) => money(r.insurance_paid) },
    { id: 'patient', label: 'Patient Resp. ($)', width: 140, cellSx: leftNumericCellSx, render: (r) => money(r.patient_responsibility) },
    { id: 'status', label: 'Status', width: 150, render: (r) => <StatusChip label={CLAIM_STATUS_LABEL[r.status]} tones={CLAIM_STATUS_TONE} /> },
    ...(canOpenClaim ? [{
      id: 'actions', label: '', align: 'right' as const, width: ACTIONS_COLUMN_WIDTH,
      render: (r: ClaimList) => menu('Claim actions', [{ label: 'View Claim', icon: <VisibilityOutlinedIcon />, onClick: () => openClaim(r.uuid) }]),
    }] : []),
  ];

  const paymentColumns: DataTableColumn<Payment>[] = [
    { id: 'receipt', label: 'Receipt #', width: 170, render: (r) => r.receipt_number ?? DASH },
    { id: 'date', label: 'Received', width: 180, render: (r) => formatDateTime(r.received_at) },
    { id: 'method', label: 'Method', width: 110, render: (r) => PAYMENT_METHOD_LABEL[r.method] },
    { id: 'reason', label: 'Reason', render: (r) => PAYMENT_REASON_LABEL[r.reason] },
    {
      // The visit a payment was taken for — a copay at check-in names its appointment even before it has an invoice;
      // a payment on a visit's invoice (self pay) names the visit of the invoice it paid.
      id: 'appointment', label: 'Appointment', width: 210,
      render: (r) => { const visit = paymentVisits(r); return visit ? <Clip text={visit} maxWidth={190} /> : DASH; },
    },
    {
      id: 'applied', label: 'Applied To', width: 190,
      render: (r) => {
        const invoices = r.allocations.filter((a) => !a.released_at).map((a) => a.invoice_number);
        // A copay with no invoice yet is held for its visit, not loose credit on the account.
        const held = isHeldVisitCopay(r) ? 'Visit copay' : 'Account credit';
        return <Clip text={invoices.length ? [...new Set(invoices)].join(', ') : held} maxWidth={170} />;
      },
    },
    // Reference is hidden for now; the receipt still shows it.
    // { id: 'reference', label: 'Reference', width: 140, render: (r) => r.reference || DASH },
    { id: 'by', label: 'Collected By', render: (r) => <Clip text={r.collected_by || DASH} maxWidth={180} /> },
    { id: 'amount', label: 'Amount ($)', width: 120, cellSx: leftNumericCellSx, render: (r) => money(r.amount) },
    { id: 'status', label: 'Status', width: 130, render: (r) => <StatusChip label={PAYMENT_STATUS_LABEL[r.status]} tones={PAYMENT_STATUS_TONE} /> },
    {
      id: 'actions', label: '', align: 'right', width: ACTIONS_COLUMN_WIDTH,
      // The receipt opens with its own Download and Print.
      render: (r) => menu('Payment actions', [{ label: 'View Receipt', icon: <ReceiptLongOutlinedIcon />, onClick: () => setReceipt(r.uuid) }]),
    },
  ];

  const estimateColumns: DataTableColumn<GEstimate>[] = [
    { id: 'created', label: 'Saved', width: 130, render: (r) => formatDate(r.created_at) },
    { id: 'dos', label: 'Scheduled DOS', width: 140, render: (r) => formatDate(r.scheduled_dos) },
    { id: 'provider', label: 'Main Provider', render: (r) => <Clip text={r.main_provider_detail?.name || DASH} maxWidth={200} /> },
    { id: 'payer', label: 'Insurance', render: (r) => <Clip text={r.insurance?.payer_name || 'Self Pay'} maxWidth={200} /> },
    { id: 'codes', label: 'Procedures', render: (r) => <Clip text={(r.procedures ?? []).map((p) => p.code).join(', ') || DASH} maxWidth={200} /> },
    { id: 'billed', label: 'Total Billed ($)', width: 140, cellSx: leftNumericCellSx, render: (r) => money(r.totals.total_billed) },
    { id: 'due', label: 'Patient Due ($)', width: 140, cellSx: leftNumericCellSx, render: (r) => money(r.totals.patient_due) },
    {
      id: 'actions', label: '', align: 'right', width: ACTIONS_COLUMN_WIDTH,
      // The estimate opens as it prints, with Download and Print Estimation.
      render: (r) => menu('Estimate actions', [{ label: 'View / Print', icon: <VisibilityOutlinedIcon />, onClick: () => setViewing(r) }]),
    },
  ];

  const pager = (count: number) => (
    <Paginator
      page={paging.page}
      totalPages={Math.ceil(count / paging.rowsPerPage)}
      totalRecord={count}
      defaultSize={paging.rowsPerPage}
      onPageChange={paging.handlePageChange}
      onRecordsPerPageChange={paging.handleRowsPerPageChange}
    />
  );

  return (
    <ModuleFrame
      title="Billing"
      hideTitle
      fillRow
      tabs={
        <PillTabs
          value={tab}
          options={[...BILLING_TABS]}
          onChange={(next) => navigate(`/patients/${patient.uuid}/billing/${next}`)}
          ariaLabel="Billing tabs"
          variant="track"
        />
      }
      actions={tab === 'ledger' && (
        // With visits ticked: their ledgers, one to a page. With none: the whole account's statement.
        <>
          <CustomButton variant="outline" size="sm" icon={<MaterialSymbol name="download" size={16} />} loading={sheetBusy === 'download'} disabled={!ledger.entries.length || sheetBusy === 'print'} onClick={() => sheet('download')}>
            {pickedVisits.length ? `Download Selected (${pickedVisits.length})` : 'Download'}
          </CustomButton>
          <CustomButton variant="outline" size="sm" icon={<MaterialSymbol name="print" size={16} />} loading={sheetBusy === 'print'} disabled={!ledger.entries.length || sheetBusy === 'download'} onClick={() => sheet('print')}>
            {pickedVisits.length ? `Print Selected (${pickedVisits.length})` : 'Print'}
          </CustomButton>
        </>
      )}
    >
      {tiles.length > 0 && (
        <Box sx={{ mb: 1.5 }}>
          <StatTiles tiles={tiles} columns={tiles.length} dense loading={tab === 'ledger' ? ledger.isLoading : totalsLoading} />
        </Box>
      )}
      <Box sx={chartTableSx}>
        {tab === 'ledger' && (
          // By appointment: one accordion per visit, each with its own transactions, balance and Download.
          <LedgerVisits
            ledgers={visitLedgers.ledgers}
            columns={ledgerColumns}
            isLoading={visitLedgers.isLoading}
            isError={visitLedgers.isError}
            picked={pickedVisits}
            onPick={setPickedVisits}
            onDownload={(key) => setVisitSheet({ keys: [key], action: 'download' })}
            busy={visitSheet !== null || ledgerSheet !== null}
          />
        )}
        {/* Visit Payments is off (see `BILLING_TABS`):
        {tab === 'visit-payments' && (
          shortcut: the payments arrive whole and unpaged — page them in the API if a chart reaches the hundreds.
          <DataTable<EncounterPayment>
            key="visit-payments"
            fillHeight
            ariaLabel="Payments received against the patient's visits"
            columns={visitColumns}
            rows={encounters.rows}
            getRowKey={(r) => r.appointment}
            loading={encounters.isLoading}
            error={encounters.isError}
            minWidth={1000}
          />
        )}
        */}
        {tab === 'invoices' && (
          <DataTable<InvoiceList>
            key="invoices"
            fillHeight
            ariaLabel="Patient invoices"
            columns={invoiceColumns}
            rows={invoices.rows}
            getRowKey={(r) => r.uuid}
            loading={invoices.isLoading}
            error={invoices.isError}
            minWidth={1100}
            onRowClick={canOpenInvoice ? (r) => openInvoice(r.uuid) : undefined}
            footer={pager(invoices.count)}
          />
        )}
        {tab === 'claims' && (
          <DataTable<ClaimList>
            key="claims"
            fillHeight
            ariaLabel="Patient claims"
            columns={claimColumns}
            rows={claims.rows}
            getRowKey={(r) => r.uuid}
            loading={claims.isLoading}
            error={claims.isError}
            minWidth={1300}
            onRowClick={canOpenClaim ? (r) => openClaim(r.uuid) : undefined}
            footer={pager(claims.count)}
          />
        )}
        {tab === 'payments' && (
          <DataTable<Payment>
            key="payments"
            fillHeight
            ariaLabel="Patient payments"
            columns={paymentColumns}
            rows={payments.rows}
            getRowKey={(r) => r.uuid}
            loading={payments.isLoading}
            error={payments.isError}
            minWidth={1400}
            onRowClick={(r) => setReceipt(r.uuid)}
            footer={pager(payments.count)}
          />
        )}
        {tab === 'estimates' && (
          <DataTable<GEstimate>
            key="estimates"
            fillHeight
            ariaLabel="Patient estimates"
            columns={estimateColumns}
            rows={estimates.rows}
            getRowKey={(r) => r.uuid}
            loading={estimates.isLoading}
            error={estimates.isError}
            minWidth={1100}
            onRowClick={setViewing}
            footer={pager(estimates.count)}
          />
        )}
      </Box>
      <CustomDialog open={!!viewing} onClose={() => setViewing(null)} title="gEstimate" width={{ xs: '96vw', md: 1000 }}>
        {viewing && <GEstimatePreview estimate={viewing} onClose={() => setViewing(null)} onError={showError} />}
      </CustomDialog>
      {/* Visit Payments is off (see `BILLING_TABS`):
      <CustomDialog
        open={!!paymentsOf}
        onClose={() => setPaymentsOf(null)}
        title={`Payments · ${paymentsOf ? formatDate(paymentsOf.service_date) : ''}`}
        width={{ xs: '96vw', md: 1100 }}
      >
        {paymentsOf && (
          <DataTable<EncounterPaymentLine>
            ariaLabel="Payments received against the visit"
            columns={visitPaymentColumns}
            rows={paymentsOf.payments}
            getRowKey={(r) => `${r.source}-${r.payment ?? r.remittance}-${r.received_at}-${r.amount}`}
            minWidth={1000}
          />
        )}
      </CustomDialog>
      */}
      {receiptsOf && (
        <InvoiceReceiptsPrint
          uuid={receiptsOf}
          action="view"
          onDone={sheetDone('receipts', 'download', () => setReceiptsOf(null))}
        />
      )}
      {paying && (
        <CollectPaymentDialog
          onClose={() => setPaying(null)}
          patient={{ uuid: patient.uuid, name: patient.fullName, mrn: patient.mrn }}
          invoice={{ uuid: paying.uuid, invoice_number: paying.invoice_number, balance: paying.balance, invoice_type: paying.invoice_type }}
          onPaid={(receipt) => setCollected(receipt.uuid)}
          onStripePaid={(receiptUuid) => receiptUuid && setReceipt(receiptUuid)}
        />
      )}
      <ReceiptDialog uuid={receipt} onClose={() => setReceipt(null)} onError={showError} />
      <CollectionReceiptDialog uuid={collected} onClose={() => setCollected(null)} onError={showError} />
      {invoiceSheet && (
        <InvoicePrint
          key={`${invoiceSheet.uuid}-${invoiceSheet.action}`}
          uuid={invoiceSheet.uuid}
          action={invoiceSheet.action}
          onDone={sheetDone('invoice', invoiceSheet.action, () => setInvoiceSheet(null))}
        />
      )}
      {ledgerSheet && summary && (
        <LedgerPrint
          patient={{ name: patient.fullName, mrn: patient.mrn }}
          summary={summary}
          entries={ledger.entries}
          action={ledgerSheet}
          onDone={sheetDone('ledger', ledgerSheet, () => setLedgerSheet(null))}
        />
      )}
      {visitSheet && (
        <VisitLedgerPrint
          key={`${visitSheet.keys.join('-')}-${visitSheet.action}`}
          patient={{ name: patient.fullName, mrn: patient.mrn }}
          ledgers={visitLedgers.ledgers.filter((ledger) => visitSheet.keys.includes(visitLedgerKey(ledger)))}
          action={visitSheet.action}
          onDone={sheetDone('ledger', visitSheet.action, () => setVisitSheet(null))}
        />
      )}
      {refundsOpen && <RefundEntriesDialog patientUuid={patient.uuid} onClose={() => setRefundsOpen(false)} />}
      {snackbar}
    </ModuleFrame>
  );
}

