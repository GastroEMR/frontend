import { useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { Box, Typography } from '@mui/material';
import {
  CardSkeleton, CustomButton, DataTable, MaterialSymbol, TruncatedText, type DataTableColumn, type MaterialSymbolName,
} from '../../../../components/common';
import { formatDate, formatMoney } from '../../../../lib/formatters';
import type { InvoiceDetail, InvoiceLine } from '../../../../sdk/schemas';
import { palette } from '../../../../theme/palette';
import PermissionGate from '../../../auth/components/permission-gate';
import { useBackTo } from '../../hooks/use-back-to';
import { useInvoiceDetail } from '../../hooks/use-invoices';
import { CareTypeCell, StatusChip } from '../billing-cells';
import { DASH, money, numericCellSx } from '../billing-format';
import CollectPaymentDialog from '../payments/collect-payment-dialog';
import { PAYMENT_METHOD_LABEL, allocationAt, paymentModeOf } from '../payments/payment-schema';
import type { SheetAction } from '../payments/print-sheet';
import InvoiceReceiptsPrint from '../payments/invoice-receipts-print';
import CollectionReceiptDialog from '../payments/collection-receipt-dialog';
import ReceiptDialog from '../payments/receipt-dialog';
import { AWAITING_EOB, AWAITING_EOB_TONE, INVOICE_STATUS_LABEL, INVOICE_STATUS_TONE, INVOICE_TYPE_LABEL, hasProviderRoles, insuranceAdjustments, invoiceMoneyRows, providerRows, showsInsuranceBreakdown } from './invoice-data';
import { PageHead } from './invoice-form';
import {
  asideSx, cardSx, dueHeroSx, eventDotSx, factLabelSx, factValueSx, infoGridSx, pageGridSx, sectionHeadSx, stepsSx,
} from './invoice-page-styles';
import { paidEvents, type HistoryReceipt, type PaidPart } from './invoice-history';
import InvoicePrint from './invoice-print';

const OPEN = ['pending', 'partially_paid'];
const BILL_TO_TONE = { Insurance: 'info', Patient: 'neutral' } as const;

/**
 * View Invoice (`/billing/invoices/:uuid`) — the invoice as a document, not a
 * locked form: who and what it bills, its items, every transaction against it,
 * and the balance; Collect Payment, Download, Print and Edit at the top.
 */
export default function InvoiceView({ uuid, success, error }: { uuid: string; success: (m: string) => void; error: (m: string) => void }) {
  const navigate = useNavigate();
  const { invoice, isLoading, isError } = useInvoiceDetail(uuid);
  const [collecting, setCollecting] = useState(false);
  const [receipt, setReceipt] = useState<string | null>(null);
  const [collected, setCollected] = useState<string | null>(null);
  const [sheet, setSheet] = useState<SheetAction | null>(null);
  const [receipts, setReceipts] = useState(false);
  const backTo = useBackTo('/billing?tab=invoice');
  const back = () => navigate(backTo.to);

  if (!invoice) {
    return (
      <>
        <PageHead title="Invoice" onBack={back} />
        {isLoading && <CardSkeleton fields={8} />}
        {isError && <Typography sx={{ fontSize: 13, color: palette.text.secondary }}>This invoice could not be loaded. Go back and try again.</Typography>}
      </>
    );
  }

  const open = OPEN.includes(invoice.status) && Number(invoice.balance) > 0;
  const status = (
    <Box sx={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 1, mt: 0.5 }}>
      <StatusChip label={INVOICE_STATUS_LABEL[invoice.status]} tones={INVOICE_STATUS_TONE} />
      {invoice.awaiting_eob && <StatusChip label={AWAITING_EOB} tones={AWAITING_EOB_TONE} />}
      <Typography component="span" sx={{ fontSize: 13, color: palette.text.secondary }}>
        {INVOICE_TYPE_LABEL[invoice.invoice_type]} · Invoiced {formatDate(invoice.invoice_date)}
      </Typography>
    </Box>
  );

  return (
    <Box>
      <PageHead title={`Invoice ${invoice.invoice_number ?? ''}`} subtitle={status} onBack={back}>
        <CustomButton variant="outline" icon={<MaterialSymbol name="download" size={16} />} loading={sheet === 'download'} onClick={() => setSheet('download')}>Download</CustomButton>
        <CustomButton variant="outline" icon={<MaterialSymbol name="print" size={16} />} loading={sheet === 'print'} onClick={() => setSheet('print')}>Print</CustomButton>
        {invoice.allocations.length > 0 && (
          <CustomButton variant="outline" icon={<MaterialSymbol name="download" size={16} />} loading={receipts} onClick={() => setReceipts(true)}>Download Receipts</CustomButton>
        )}
        {invoice.editable && (
          <PermissionGate permission="billing.add_invoice">
            <CustomButton variant="outline" icon={<MaterialSymbol name="edit" size={16} />} onClick={() => navigate(`/billing/invoices/${uuid}/edit`, { state: backTo.keep })}>Edit</CustomButton>
          </PermissionGate>
        )}
        {open && (
          <PermissionGate permission="billing.collect_payment">
            <CustomButton icon={<MaterialSymbol name="payments" size={16} />} onClick={() => setCollecting(true)}>Collect Payment</CustomButton>
          </PermissionGate>
        )}
      </PageHead>

      <Box sx={pageGridSx}>
        <Box sx={stepsSx}>
          {invoice.awaiting_eob && (
            <Notice icon="schedule">
              The insurance codes are with the payer. The patient pays their own codes now; their share of the insurance codes
              is added when the EOB is posted, and the invoice settles after that.
            </Notice>
          )}
          {invoice.cancel_reason && (
            <Notice icon="info">{`Cancelled ${formatDate(invoice.cancelled_at)}: ${invoice.cancel_reason}`}</Notice>
          )}
          <Facts invoice={invoice} />
          <Items invoice={invoice} />
          {invoice.note && (
            <Card title="Invoice Note" icon="description">
              <Typography sx={{ fontSize: 14, whiteSpace: 'pre-wrap' }}>{invoice.note}</Typography>
            </Card>
          )}
          <History invoice={invoice} onReceipt={(r) => (r.kind === 'collection' ? setCollected(r.uuid) : setReceipt(r.uuid))} />
        </Box>
        <Box sx={asideSx}>
          <Summary invoice={invoice} />
        </Box>
      </Box>

      {collecting && (
        <CollectPaymentDialog
          onClose={() => setCollecting(false)}
          patient={{ uuid: invoice.patient.uuid, name: invoice.patient.name, mrn: invoice.patient.mrn }}
          invoice={{ uuid: invoice.uuid, invoice_number: invoice.invoice_number, balance: invoice.balance, invoice_type: invoice.invoice_type }}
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
      <ReceiptDialog uuid={receipt} onClose={() => setReceipt(null)} onError={error} />
      <CollectionReceiptDialog uuid={collected} onClose={() => setCollected(null)} onError={error} />
      {receipts && (
        <InvoiceReceiptsPrint
          uuid={invoice.uuid}
          onDone={(ok) => {
            setReceipts(false);
            if (!ok) error('Could not generate the PDF. Please try again.');
          }}
        />
      )}
      {sheet && (
        <InvoicePrint
          uuid={invoice.uuid}
          action={sheet}
          onDone={(ok) => {
            setSheet(null);
            if (!ok) error('Could not generate the PDF. Please try again.');
          }}
        />
      )}
    </Box>
  );
}

function Card({ title, icon, aside, children }: { title: string; icon: MaterialSymbolName; aside?: ReactNode; children: ReactNode }) {
  return (
    <Box sx={cardSx}>
      <Box sx={sectionHeadSx}>
        <Typography sx={{ fontSize: 15, fontWeight: 600, display: 'flex', alignItems: 'center', gap: 1 }}>
          <MaterialSymbol name={icon} size={18} />{title}
        </Typography>
        {aside}
      </Box>
      <Box sx={{ p: 2 }}>{children}</Box>
    </Box>
  );
}

function Notice({ icon, children }: { icon: MaterialSymbolName; children: ReactNode }) {
  return (
    <Box sx={{ display: 'flex', gap: 1, alignItems: 'flex-start', px: 2, py: 1.5, borderRadius: '10px', backgroundColor: palette.secondary['10'] }}>
      <MaterialSymbol name={icon} size={18} color={palette.text.secondary} />
      <Typography sx={{ fontSize: 13, color: palette.text.secondary }}>{children}</Typography>
    </Box>
  );
}

function Fact({ label, value }: { label: string; value: ReactNode }) {
  return (
    <Box sx={{ minWidth: 0 }}>
      <Typography sx={factLabelSx}>{label}</Typography>
      <Typography component="div" sx={factValueSx}>{value || DASH}</Typography>
    </Box>
  );
}

/** Who is billed, for what visit, and — when it came from one — the claim. */
function Facts({ invoice }: { invoice: InvoiceDetail }) {
  const roles = hasProviderRoles(invoice.invoice_type);
  const cards = 2 + Number(roles) + Number(!!invoice.claim);
  return (
    <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: `repeat(${cards}, minmax(0, 1fr))` }, gap: 2 }}>
      <Card title="Bill To" icon="person">
        <Box sx={infoGridSx}>
          <Fact label="Patient" value={invoice.patient.name} />
          <Fact label="MRN" value={invoice.patient.mrn} />
          <Fact label="Email" value={invoice.patient_email} />
        </Box>
      </Card>
      <Card title="Invoice" icon="description">
        <Box sx={infoGridSx}>
          <Fact label="Due Date" value={formatDate(invoice.due_date)} />
          <Fact label="Date of Service" value={invoice.service_date ? formatDate(invoice.service_date) : null} />
          {!roles && <Fact label="Provider" value={invoice.provider?.name} />}
          <Fact label="Care Type" value={invoice.care_type && <CareTypeCell careType={invoice.care_type} />} />
          <Fact label="Visit Type" value={invoice.appointment_type?.name} />
        </Box>
      </Card>
      {roles && <Card title="Providers" icon="stethoscope">
        <Box sx={infoGridSx}>
          {providerRows(invoice.providers).map(([label, value]) => <Fact key={label} label={label} value={value} />)}
        </Box>
      </Card>}
      {invoice.claim && (
        <Card title="Insurance Claim" icon="layers">
          <Box sx={infoGridSx}>
            <Fact label="Claim" value={invoice.claim.claim_number} />
            <Fact label="Charge" value={money(invoice.claim.total_charge, { symbol: true })} />
            <Fact label="Insurance Paid" value={money(invoice.claim.insurance_paid, { symbol: true })} />
            {showsInsuranceBreakdown(invoice) && <Fact label="Insurance Adjustments" value={money(insuranceAdjustments(invoice).toFixed(2), { symbol: true })} />}
            {showsInsuranceBreakdown(invoice) && <Fact label="Patient Responsibility" value={money(invoice.total, { symbol: true })} />}
          </Box>
        </Card>
      )}
    </Box>
  );
}

/** The items as a table: what was billed, at what price, and who pays it. */
function Items({ invoice }: { invoice: InvoiceDetail }) {
  const split = invoice.lines.some((line) => line.bill_to === 'insurance');
  const columns: DataTableColumn<InvoiceLine>[] = [
    { id: 'n', label: '#', width: 48, render: (line) => line.line_number },
    { id: 'code', label: 'Code', width: 100, render: (line) => <Typography sx={{ fontSize: 14, fontWeight: 600 }}>{line.code || 'Fee'}</Typography> },
    { id: 'description', label: 'Description', cellSx: { maxWidth: 0 }, render: (line) => <TruncatedText text={line.description || DASH} sx={{ fontSize: 14 }} /> },
    ...(split ? [{
      id: 'billTo', label: 'Billed To', width: 120,
      render: (line: InvoiceLine) => <StatusChip label={line.bill_to === 'insurance' ? 'Insurance' : 'Patient'} tones={BILL_TO_TONE} />,
    }] : []),
    { id: 'qty', label: 'Qty', width: 70, align: 'right', cellSx: numericCellSx, render: (line) => Number(line.quantity) },
    { id: 'price', label: 'Price', width: 110, align: 'right', cellSx: numericCellSx, render: (line) => money(line.unit_price) },
    { id: 'total', label: 'Total', width: 120, align: 'right', cellSx: numericCellSx, render: (line) => <Typography sx={{ fontSize: 14, fontWeight: 600 }}>{money(line.amount)}</Typography> },
  ];
  return (
    <Box sx={cardSx}>
      <Box sx={sectionHeadSx}>
        <Typography sx={{ fontSize: 15, fontWeight: 600, display: 'flex', alignItems: 'center', gap: 1 }}>
          <MaterialSymbol name="assignment" size={18} />Items
          <Box component="span" sx={{ fontSize: 12, fontWeight: 600, px: 1, py: 0.25, borderRadius: '10px', backgroundColor: palette.primary['00'], color: palette.primary['80'] }}>
            {invoice.lines.length}
          </Box>
        </Typography>
      </Box>
      <DataTable<InvoiceLine> ariaLabel="Invoice items" columns={columns} rows={[...invoice.lines]} getRowKey={(line) => line.uuid} minWidth={split ? 760 : 640} />
    </Box>
  );
}

interface Event { at: string; icon: MaterialSymbolName; tone: string; title: ReactNode; detail?: string; amount?: string; receipt?: HistoryReceipt }

/** Every transaction on the invoice, newest first: raised, sent, each payment (and its release), written off, cancelled.
 * The wallet and the payment taken with it on one Collect Payment are one line, with their combined receipt. */
function History({ invoice, onReceipt }: { invoice: InvoiceDetail; onReceipt: (receipt: HistoryReceipt) => void }) {
  const parts: PaidPart[] = invoice.allocations.map((a) => {
    const p = a.payment;
    const how = p.processor === 'stripe' ? 'Card · charged through Stripe'
      : p.method === 'check' ? paymentModeOf(p) : `${PAYMENT_METHOD_LABEL[p.method]}${p.reference ? ` · Ref ${p.reference}` : ''}`;
    // TODO(sdk:gen): typed here until the SDK has `collection_receipt`.
    const collection = (a as { collection_receipt?: string | null }).collection_receipt ?? null;
    // Paid from the patient's wallet: the money was taken earlier (its receipt says how); this line is the wallet,
    // on the day it was applied — not a new payment by cash / card / check.
    return a.from_credit ? {
      at: allocationAt(a), source: 'Wallet', amount: Number(a.amount), collection, receipt: { kind: 'payment', uuid: p.uuid },
      detail: `from receipt ${p.receipt_number ?? ''} · ${how}, ${formatDate(p.received_at)}`,
    } : {
      at: p.received_at, source: p.processor === 'stripe' ? 'Card' : PAYMENT_METHOD_LABEL[p.method], amount: Number(a.amount), collection,
      receipt: { kind: 'payment', uuid: p.uuid }, detail: [how, p.received_by ? `by ${p.received_by}` : ''].filter(Boolean).join(' · '),
    };
  });
  const events: Event[] = [
    { at: invoice.created_at, icon: 'description' as const, tone: palette.informative['70'], title: 'Invoice raised', amount: money(invoice.total, { symbol: true }) },
    ...(invoice.sent_at ? [{
      at: invoice.sent_at, icon: 'send' as const, tone: palette.informative['70'],
      title: `Sent to the patient${invoice.sent_count > 1 ? ` (${invoice.sent_count} times)` : ''}`,
    }] : []),
    ...paidEvents(parts).map((e): Event => ({
      at: e.at, icon: 'payments', tone: palette.positive.main, title: e.title, detail: e.detail, receipt: e.receipt,
      amount: money(e.amount.toFixed(2), { symbol: true }),
    })),
    ...invoice.allocations.filter((a) => a.released_at).map((a): Event => ({
      at: a.released_at!, icon: 'swap_horiz', tone: palette.warning['70'], title: 'Payment released as credit',
      detail: `${a.payment.receipt_number} moved to the patient's credit`, amount: `−${money(a.amount, { symbol: true })}`,
    })),
    ...(invoice.written_off_at ? [{
      at: invoice.written_off_at, icon: 'remove' as const, tone: palette.negative.main, title: 'Written off',
      detail: invoice.write_off_reason, amount: money(invoice.written_off_amount, { symbol: true }),
    }] : []),
    ...(invoice.cancelled_at ? [{ at: invoice.cancelled_at, icon: 'cancel' as const, tone: palette.neutral['60'], title: 'Cancelled', detail: invoice.cancel_reason }] : []),
  ].sort((a, b) => b.at.localeCompare(a.at));

  return (
    <Card title="Transaction History" icon="schedule" aside={<Typography sx={{ fontSize: 13, color: palette.text.secondary }}>{events.length} event{events.length === 1 ? '' : 's'}</Typography>}>
      <Box component="ol" sx={{ listStyle: 'none', m: 0, p: 0 }}>
        {events.map((event, index) => (
          <Box component="li" key={`${event.at}-${index}`} sx={{ display: 'flex', gap: 1.5, position: 'relative', pb: index === events.length - 1 ? 0 : 2 }}>
            {index < events.length - 1 && (
              <Box aria-hidden sx={{ position: 'absolute', left: 15, top: 32, bottom: 0, width: 2, backgroundColor: palette.neutral['10'] }} />
            )}
            <Box component="span" sx={eventDotSx(event.tone)}><MaterialSymbol name={event.icon} size={16} /></Box>
            <Box sx={{ flex: 1, minWidth: 0 }}>
              <Box sx={{ display: 'flex', alignItems: 'baseline', gap: 1, flexWrap: 'wrap' }}>
                <Typography sx={{ fontSize: 14, fontWeight: 600 }}>{event.title}</Typography>
                {event.receipt && (
                  <Box component="button" type="button" onClick={() => onReceipt(event.receipt!)} sx={{ border: 0, background: 'none', p: 0, cursor: 'pointer', fontSize: 13, color: palette.primary.main, textDecoration: 'underline' }}>
                    View receipt
                  </Box>
                )}
                {event.amount && <Typography sx={{ fontSize: 14, fontWeight: 600, ml: 'auto', fontVariantNumeric: 'tabular-nums' }}>{event.amount}</Typography>}
              </Box>
              <Typography sx={{ fontSize: 12.5, color: palette.text.secondary }}>
                {formatDate(event.at)}{event.detail ? ` · ${event.detail}` : ''}
              </Typography>
            </Box>
          </Box>
        ))}
      </Box>
    </Card>
  );
}

/** The money, top to bottom, ending in what is still owed. */
function Summary({ invoice }: { invoice: InvoiceDetail }) {
  // The same rows the printed invoice shows; an insurance invoice reads charges → insurance paid → adjustments → what the patient owes.
  const rows = invoiceMoneyRows(invoice).map(({ label, value }): [string, string] => [label, value]);
  const paidShare = Number(invoice.total) > 0 ? Math.min(100, (Number(invoice.paid_amount) / Number(invoice.total)) * 100) : 0;
  return (
    <>
      <Box sx={dueHeroSx}>
        <Typography sx={{ fontSize: 12, fontWeight: 600, letterSpacing: '0.06em', textTransform: 'uppercase', opacity: 0.85 }}>Balance Due</Typography>
        <Typography sx={{ fontSize: 28, fontWeight: 700, lineHeight: 1.2 }}>{formatMoney(Number(invoice.balance), { symbol: true })}</Typography>
        <Box sx={{ mt: 1, height: 6, borderRadius: 3, backgroundColor: palette.primary['80'], overflow: 'hidden' }} aria-hidden>
          <Box sx={{ width: `${paidShare}%`, height: '100%', backgroundColor: palette.solid.white }} />
        </Box>
        <Typography sx={{ fontSize: 12.5, opacity: 0.85, mt: 0.5 }}>{Math.round(paidShare)}% paid · due {formatDate(invoice.due_date)}</Typography>
      </Box>
      <Box sx={{ ...cardSx, p: 2, display: 'grid', gridTemplateColumns: '1fr auto', rowGap: 1.25 }}>
        {rows.map(([label, value]) => (
          <Box key={label} sx={{ display: 'contents' }}>
            <Typography sx={{ fontSize: 13, color: palette.text.secondary }}>{label}</Typography>
            <Typography sx={{ fontSize: 14, textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>{value}</Typography>
          </Box>
        ))}
        <Box sx={{ gridColumn: '1 / -1', borderTop: `1px solid ${palette.neutral['10']}` }} />
        <Typography sx={{ fontSize: 14, fontWeight: 600 }}>Balance</Typography>
        <Typography sx={{ fontSize: 14, fontWeight: 700, textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>{money(invoice.balance, { symbol: true })}</Typography>
      </Box>
    </>
  );
}
