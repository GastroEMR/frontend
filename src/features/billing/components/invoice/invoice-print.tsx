import { useEffect } from 'react';
import { Box } from '@mui/material';
import { formatDate } from '../../../../lib/formatters';
import type { InvoiceDetail } from '../../../../sdk/schemas';
import { useInvoiceDetail } from '../../hooks/use-invoices';
import { DASH, money } from '../billing-format';
import { allocationAt, allocationModeOf } from '../payments/payment-schema';
import PrintSheet, { SheetDetails, SheetNote, SheetTotalLine, type SheetAction } from '../payments/print-sheet';
import { sheetSectionTitleSx, sheetTableSx } from '../payments/print-sheet-styles';
import { AWAITING_EOB, INVOICE_STATUS_LABEL, INVOICE_TYPE_LABEL, hasProviderRoles, invoiceMoneyRows, providerRows, showsInsuranceBreakdown } from './invoice-data';

const usd = (value: string) => money(value, { symbol: true });

/** The invoice as the patient's paper, laid out like the receipt: facts, the lines, the payments, then the amounts. */
export function InvoiceDocument({ invoice }: { invoice: InvoiceDetail }) {
  const split = invoice.lines.some((line) => line.bill_to === 'insurance');
  // Only a Patient Responsibility invoice (from the remittance) shows what insurance paid and adjusted.
  const breakdown = showsInsuranceBreakdown(invoice);
  return (
    <>
      <SheetDetails
        left={[
          ['Patient Name', invoice.patient.name],
          ['MRN', invoice.patient.mrn],
          ['Email', invoice.patient_email || DASH],
          ...(hasProviderRoles(invoice.invoice_type)
            ? providerRows(invoice.providers).map(([label, value]): [string, string] => [label, value ?? DASH])
            : [['Provider', invoice.provider?.name ?? DASH] as [string, string]]),
          ['Visit Type', invoice.appointment_type?.name ?? DASH],
          ...(breakdown && invoice.claim ? [['Insurance Claim', [invoice.claim.claim_number, invoice.claim.payer_name].filter(Boolean).join(' · ')] as [string, string]] : []),
        ]}
        right={[
          ['Invoice #', invoice.invoice_number ?? DASH],
          ['Invoice Date', formatDate(invoice.invoice_date)],
          ['Due Date', formatDate(invoice.due_date)],
          ['Date of Service', invoice.service_date ? formatDate(invoice.service_date) : DASH],
          ['Invoice Type', INVOICE_TYPE_LABEL[invoice.invoice_type]],
          ['Status', `${INVOICE_STATUS_LABEL[invoice.status]}${invoice.awaiting_eob ? ` · ${AWAITING_EOB}` : ''}`],
        ]}
      />
      <Box sx={sheetSectionTitleSx}>Services</Box>
      <Box component="table" sx={sheetTableSx}>
        <thead>
          <tr>
            <th style={{ width: 22 }}>#</th><th style={{ width: 62 }}>Code</th><th>Description</th>
            {split && <th>Billed To</th>}
            <th className="num">Units</th><th className="num">Unit Price</th><th className="num">Amount</th>
          </tr>
        </thead>
        <tbody>
          {invoice.lines.map((line) => (
            <tr key={line.uuid}>
              <td>{line.line_number}</td>
              <td className="strong">{line.code || 'Fee'}</td>
              <td>{line.description || DASH}</td>
              {split && <td>{line.bill_to === 'insurance' ? 'Insurance' : 'Patient'}</td>}
              <td className="num">{Number(line.quantity)}</td>
              <td className="num">{usd(line.unit_price)}</td>
              <td className="num">{usd(line.amount)}</td>
            </tr>
          ))}
        </tbody>
      </Box>
      {!breakdown && <SheetTotalLine label="Total Charges" value={usd(invoice.subtotal)} />}
      {invoice.allocations.length > 0 && (
        <Box sx={{ breakInside: 'avoid' }}>
          <Box sx={sheetSectionTitleSx}>Payments</Box>
          <Box component="table" sx={sheetTableSx}>
            <thead>
              <tr><th>Receipt #</th><th>Payment Date</th><th>Payment Method</th><th>Reference #</th><th className="num">Amount</th></tr>
            </thead>
            <tbody>
              {invoice.allocations.map((a) => (
                <tr key={a.uuid}>
                  <td className="strong">{a.payment.receipt_number}{a.released_at && <div className="muted">Released as credit</div>}</td>
                  <td>{formatDate(allocationAt(a))}</td>
                  <td>{allocationModeOf(a)}</td>
                  <td>{a.payment.reference || DASH}</td>
                  <td className="num">{usd(a.amount)}</td>
                </tr>
              ))}
            </tbody>
          </Box>
          {!breakdown && <SheetTotalLine label="Total Paid" value={usd(invoice.paid_amount)} />}
        </Box>
      )}
      {breakdown && (
        <Box sx={{ breakInside: 'avoid' }}>
          <Box sx={sheetSectionTitleSx}>Summary</Box>
          {invoiceMoneyRows(invoice, 'Total Charges').map(({ label, value }) => <SheetTotalLine key={label} label={label} value={value} />)}
          <SheetTotalLine label="Balance Due" value={usd(invoice.balance)} />
        </Box>
      )}
      {invoice.awaiting_eob && (
        <SheetNote label={AWAITING_EOB}>Your share of the codes billed to insurance is added once the EOB from the payer is posted.</SheetNote>
      )}
      {invoice.cancel_reason && (
        <SheetNote label="Cancellation Reason">{`Cancelled ${formatDate(invoice.cancelled_at)}: ${invoice.cancel_reason}`}</SheetNote>
      )}
      {invoice.note && <SheetNote label="Notes">{invoice.note}</SheetNote>}
    </>
  );
}

/** Prints (or saves) one invoice by uuid — the row menu's Print, where nothing is loaded yet. */
export default function InvoicePrint({ uuid, action, onDone }: { uuid: string; action: SheetAction; onDone: (ok: boolean) => void }) {
  const { invoice, isError } = useInvoiceDetail(uuid);
  useEffect(() => {
    if (isError) onDone(false);
  }, [isError, onDone]);
  if (!invoice) return null;
  return (
    <PrintSheet
      title={`Invoice ${invoice.invoice_number ?? ''}`.trim()}
      heading="Invoice"
      thanks="Thank you for choosing our practice. Questions about this invoice? Contact our billing office."
      action={action}
      onDone={onDone}
    >
      <InvoiceDocument invoice={invoice} />
    </PrintSheet>
  );
}
