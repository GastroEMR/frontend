import { useState } from 'react';
import { Box, Typography } from '@mui/material';
import {
  CardSkeleton, CustomButton, CustomDialog, MaterialSymbol, compactDialogFooterSx, compactDialogSx,
} from '../../../../components/common';
import { formatDate, formatDateTime } from '../../../../lib/formatters';
import type { Payment } from '../../../../sdk/schemas';
import { palette } from '../../../../theme/palette';
import { useReceipt } from '../../hooks/use-payments';
import { DASH, money } from '../billing-format';
import { PAYMENT_METHOD_LABEL, PAYMENT_REASON_LABEL, VISIT_DUE_REASONS } from './payment-schema';
import PrintSheet, { SheetDetails, SheetNote, SheetTotalLine, type SheetAction } from './print-sheet';
import { sheetSectionTitleSx, sheetTableSx } from './print-sheet-styles';
import { walletEntries } from './receipt-wallet';

/** A receipt's payment: the practice's, or the portal's, which leaves out the staff's internal note. */
export type ReceiptPayment = Omit<Payment, 'internal_note'>;

/** What was paid on top of the invoices it settled — the patient's credit. */
const creditOf = (payment: ReceiptPayment) => {
  const applied = payment.allocations.filter((a) => !a.released_at).reduce((sum, a) => sum + Number(a.amount), 0);
  return Math.max(0, Number(payment.amount) - applied);
};

/** The receipt itself, laid out like a practice receipt — the dialog shows it and the PDF prints the same thing. */
export function ReceiptDocument({ payment }: { payment: ReceiptPayment }) {
  const credit = creditOf(payment);
  // A visit payment taken at check-in (copay, co-insurance, deductible or patient responsibility) is held for that
  // visit until its invoice uses it or it is released (`copay_released_at`): applied to the appointment, not left as
  // wallet credit, and the receipt says so (KAN-795). Once released, what is left is wallet money like any other.
  const held = (VISIT_DUE_REASONS as readonly string[]).includes(payment.reason) && !payment.copay_released_at;
  const visit = held && credit > 0 ? payment.appointment : null;
  const applied = Number(payment.amount) - (visit ? 0 : credit);
  const wallet = walletEntries(payment, Boolean(visit));
  const usd = (value: string | number) => money(Number(value).toFixed(2), { symbol: true });
  return (
    <>
      <SheetDetails
        left={[
          ['Patient Name', payment.patient.name],
          ['MRN', payment.patient.mrn],
          ['Date of Birth', formatDate(payment.patient.dob)],
          ['Payment Amount', usd(payment.amount)],
          ['Payment Date', formatDateTime(payment.received_at)],
          ['Payment Method', PAYMENT_METHOD_LABEL[payment.method]],
          ...(payment.card ? [['Card Number', `${payment.card.brand} •••• •••• •••• ${payment.card.last_four}`] as [string, string]] : []),
        ]}
        right={[
          ['Receipt #', payment.receipt_number ?? DASH],
          ['Provider', payment.provider_name || payment.appointment?.provider_name || DASH],
          [payment.method === 'check' ? 'Cheque No.' : 'Reference #', payment.reference || DASH],
          ...(payment.check_date ? [['Cheque Date', formatDate(payment.check_date)] as [string, string]] : []),
          ['Reason', PAYMENT_REASON_LABEL[payment.reason]],
          ['Collected By', payment.collected_by || DASH],
          ...(payment.appointment ? [['Appointment', [formatDateTime(payment.appointment.start_datetime), payment.appointment.appointment_type].filter(Boolean).join(' · ')] as [string, string]] : []),
        ]}
      />
      <Box sx={sheetSectionTitleSx}>Invoices</Box>
      <Box component="table" sx={sheetTableSx}>
        <thead>
          <tr>
            <th>Invoice #</th><th>Billed By</th><th>Service Date</th><th>Invoice Date</th>
            <th className="num">Amount</th><th className="num">Invoice Due</th><th className="num">Payment Applied</th>
          </tr>
        </thead>
        <tbody>
          {payment.allocations.map((a) => (
            <tr key={`${a.invoice}-${a.amount}`}>
              <td className="strong">
                {a.invoice_number}
                {a.from_credit && <div className="muted">Paid from wallet</div>}
                {a.released_at && <div className="muted">Cancelled, held as credit</div>}
              </td>
              <td>{a.billed_by || DASH}</td>
              <td>{a.service_date ? formatDate(a.service_date) : DASH}</td>
              <td>{formatDate(a.invoice_date)}</td>
              <td className="num">{usd(a.invoice_total)}</td>
              <td className="num">{usd(a.invoice_balance)}</td>
              <td className="num">{usd(a.amount)}</td>
            </tr>
          ))}
          {visit && (
            <tr>
              <td className="strong">
                Visit {PAYMENT_REASON_LABEL[payment.reason]}
                <div className="muted">Applied to this appointment; its invoice is not made yet</div>
              </td>
              <td>{visit.provider_name || DASH}</td>
              <td>{formatDate(visit.start_datetime)}</td>
              <td>{DASH}</td>
              <td className="num">{DASH}</td>
              <td className="num">{DASH}</td>
              <td className="num">{usd(credit)}</td>
            </tr>
          )}
          {!payment.allocations.length && !visit && <tr><td colSpan={7} className="muted">Not applied to an invoice; held as account credit.</td></tr>}
        </tbody>
      </Box>
      <Box sx={{ mt: 2, mb: 2, '& > *': { width: 'fit-content' } }}><SheetTotalLine label="Total Payment Applied" value={usd(applied)} /></Box>
      {wallet.length > 0 && (
        <>
          <Box sx={sheetSectionTitleSx}>Wallet</Box>
          <Box component="table" sx={sheetTableSx}>
            <thead>
              <tr><th>Date</th><th>Entry</th><th>Invoice #</th><th className="num">Amount</th></tr>
            </thead>
            <tbody>
              {wallet.map((e) => (
                <tr key={e.key}>
                  <td>{formatDateTime(e.date)}</td>
                  <td className="strong">{e.label}</td>
                  <td>{e.invoiceNumber ?? DASH}</td>
                  <td className="num">{e.amount < 0 ? `-${usd(-e.amount)}` : usd(e.amount)}</td>
                </tr>
              ))}
            </tbody>
          </Box>
        </>
      )}
      {payment.patient_note && <SheetNote label="Notes">{payment.patient_note}</SheetNote>}
    </>
  );
}

export const RECEIPT_THANKS = 'Thank you for your payment. Please keep this receipt for your records.';

/** One payment's receipt, with Download / Print. `uuid` null closes it. */
export default function ReceiptDialog({ uuid, onClose, onError }: {
  uuid: string | null;
  onClose: () => void;
  /** The PDF could not be made. */
  onError: (message: string) => void;
}) {
  const { payment, isLoading, isError } = useReceipt(uuid);
  const [sheet, setSheet] = useState<SheetAction | null>(null);
  if (!uuid) return null;

  return (
    <CustomDialog open title={payment?.receipt_number ? `Receipt ${payment.receipt_number}` : 'Receipt'} onClose={onClose} width={{ xs: '95vw', md: 720 }} sx={compactDialogSx}>
      <Box sx={{ p: '6px', maxHeight: '70vh', overflowY: 'auto' }}>
        {isLoading && <CardSkeleton fields={6} />}
        {isError && <Typography sx={{ fontSize: 14, color: palette.text.secondary }}>This receipt could not be loaded. Close it and try again.</Typography>}
        {payment && <ReceiptDocument payment={payment} />}
      </Box>
      <Box sx={compactDialogFooterSx}>
        <CustomButton variant="outline" onClick={onClose}>Close</CustomButton>
        <CustomButton variant="outline" icon={<MaterialSymbol name="download" size={16} />} disabled={!payment} loading={sheet === 'download'} onClick={() => setSheet('download')}>Download</CustomButton>
        <CustomButton icon={<MaterialSymbol name="print" size={16} />} disabled={!payment} loading={sheet === 'print'} onClick={() => setSheet('print')}>Print</CustomButton>
      </Box>
      {payment && sheet && (
        <PrintSheet
          title={`Receipt ${payment.receipt_number ?? ''}`.trim()}
          heading="Payment Receipt"
          thanks={RECEIPT_THANKS}
          action={sheet}
          onDone={(ok) => {
            setSheet(null);
            if (!ok) onError('Could not generate the PDF. Please try again.');
          }}
        >
          <ReceiptDocument payment={payment} />
        </PrintSheet>
      )}
    </CustomDialog>
  );
}
