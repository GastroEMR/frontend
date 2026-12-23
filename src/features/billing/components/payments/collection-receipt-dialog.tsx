import { useState } from 'react';
import { Box, Typography } from '@mui/material';
import {
  CardSkeleton, CustomButton, CustomDialog, MaterialSymbol, compactDialogFooterSx, compactDialogSx,
} from '../../../../components/common';
import { formatDate, formatDateTime } from '../../../../lib/formatters';
import { palette } from '../../../../theme/palette';
import { useCollectionReceipt, type CollectionReceipt } from '../../hooks/use-collect-receipt';
import { DASH, money } from '../billing-format';
import { addedToWallet, receiptInvoices } from './collection-receipt';
import { PAYMENT_METHOD_LABEL, PAYMENT_REASON_LABEL } from './payment-schema';
import PrintSheet, { SheetDetails, SheetNote, SheetTotalLine, type SheetAction } from './print-sheet';
import { sheetSectionTitleSx, sheetTableSx } from './print-sheet-styles';
import { RECEIPT_THANKS } from './receipt-dialog';

const usd = (value: string | number) => money(Number(value).toFixed(2), { symbol: true });

/** "Cash", "Visa •••• 4242", "Check #1021 · 12-21-2026", with the reference when there is one. */
function paymentMethodText(payment: NonNullable<CollectionReceipt['payment']>): string {
  const method = PAYMENT_METHOD_LABEL[payment.method];
  if (payment.method === 'check') {
    return [payment.reference ? `${method} #${payment.reference}` : method, payment.check_date ? formatDate(payment.check_date) : ''].filter(Boolean).join(' · ');
  }
  const card = payment.card ? `${payment.card.brand} •••• ${payment.card.last_four}` : '';
  return [card || method, payment.reference ? `Ref ${payment.reference}` : ''].filter(Boolean).join(' · ');
}

/** An amount with how it was paid on a smaller line beneath it. */
function Amount({ value, how }: { value: number; how: string }) {
  return (
    <>
      {usd(value)}
      {how && <Box component="span" className="muted" sx={{ display: 'block', whiteSpace: 'normal' }}>{how}</Box>}
    </>
  );
}

/** One Collect Payment's receipt: what came from the wallet and what was paid now, each in its own row and column. */
export function CollectionReceiptDocument({ receipt }: { receipt: CollectionReceipt }) {
  const payment = receipt.payment;
  const invoices = receiptInvoices(receipt);
  const toWallet = addedToWallet(receipt);
  const appointment = payment?.appointment;
  // How each part was paid, under its amount in the invoice table (no separate payment table).
  const walletFrom = [...new Set(receipt.wallet_lines.map((l) => l.source_receipt).filter(Boolean))].join(', ');
  const paidBy = payment ? paymentMethodText(payment) : '';
  return (
    <>
      <SheetDetails
        left={[
          ['Patient Name', receipt.patient.name],
          ['MRN', receipt.patient.mrn],
          ['Date of Birth', formatDate(receipt.patient.dob)],
          ['Receipt Date', formatDateTime(receipt.created_at)],
        ]}
        right={[
          ['Receipt #', receipt.receipt_number ?? DASH],
          ['Collected By', receipt.collected_by || DASH],
          ['Provider', payment?.provider_name || appointment?.provider_name || DASH],
          ...(payment ? [['Reason', PAYMENT_REASON_LABEL[payment.reason]] as [string, string]] : []),
          ...(appointment ? [['Appointment', [formatDateTime(appointment.start_datetime), appointment.appointment_type].filter(Boolean).join(' · ')] as [string, string]] : []),
        ]}
      />

      <Box sx={sheetSectionTitleSx}>Invoices Paid</Box>
      <Box component="table" sx={sheetTableSx}>
        <thead>
          <tr>
            <th>Invoice #</th><th>Billed By</th><th>Service Date</th><th className="num">Invoice Total</th>
            <th className="num">Paid from Wallet</th><th className="num">Payment Collected</th><th className="num">Invoice Due</th>
          </tr>
        </thead>
        <tbody>
          {invoices.map((r) => (
            <tr key={r.invoice}>
              <td className="strong">{r.invoiceNumber || DASH}</td>
              <td>{r.billedBy || DASH}</td>
              <td>{r.serviceDate ? formatDate(r.serviceDate) : DASH}</td>
              <td className="num">{usd(r.invoiceTotal)}</td>
              <td className="num">{r.wallet ? <Amount value={r.wallet} how={walletFrom} /> : DASH}</td>
              <td className="num">{r.payment ? <Amount value={r.payment} how={paidBy} /> : DASH}</td>
              <td className="num">{usd(r.due)}</td>
            </tr>
          ))}
          {toWallet > 0 && (
            <tr>
              <td className="strong">Added to Wallet</td><td>{DASH}</td><td>{DASH}</td><td className="num">{DASH}</td>
              <td className="num">{DASH}</td><td className="num"><Amount value={toWallet} how={paidBy} /></td><td className="num">{DASH}</td>
            </tr>
          )}
          {!invoices.length && toWallet === 0 && <tr><td colSpan={7}>{DASH}</td></tr>}
        </tbody>
      </Box>
      <Box sx={{ mt: 2, mb: 2, display: 'flex', flexDirection: 'column', gap: 0.5, '& > *': { width: 'fit-content' } }}>
        <SheetTotalLine label="Paid from Wallet" value={usd(receipt.wallet_amount)} />
        <SheetTotalLine label="Payment Collected" value={usd(receipt.payment_amount)} />
        <SheetTotalLine label="Total" value={usd(receipt.total)} />
      </Box>
      {payment?.patient_note && <SheetNote label="Notes">{payment.patient_note}</SheetNote>}
    </>
  );
}

/** One Collect Payment's receipt, with Download / Print. `uuid` null closes it. */
export default function CollectionReceiptDialog({ uuid, onClose, onError }: {
  uuid: string | null;
  onClose: () => void;
  /** The PDF could not be made. */
  onError: (message: string) => void;
}) {
  const { receipt, isLoading, isError } = useCollectionReceipt(uuid);
  const [sheet, setSheet] = useState<SheetAction | null>(null);
  if (!uuid) return null;

  return (
    <CustomDialog open title={receipt?.receipt_number ? `Receipt ${receipt.receipt_number}` : 'Receipt'} onClose={onClose} width={{ xs: '95vw', md: 760 }} sx={compactDialogSx}>
      <Box sx={{ p: '6px', maxHeight: '70vh', overflowY: 'auto' }}>
        {isLoading && <CardSkeleton fields={6} />}
        {isError && <Typography sx={{ fontSize: 14, color: palette.text.secondary }}>This receipt could not be loaded. Close it and try again.</Typography>}
        {receipt && <CollectionReceiptDocument receipt={receipt} />}
      </Box>
      <Box sx={compactDialogFooterSx}>
        <CustomButton variant="outline" onClick={onClose}>Close</CustomButton>
        <CustomButton variant="outline" icon={<MaterialSymbol name="download" size={16} />} disabled={!receipt} loading={sheet === 'download'} onClick={() => setSheet('download')}>Download</CustomButton>
        <CustomButton icon={<MaterialSymbol name="print" size={16} />} disabled={!receipt} loading={sheet === 'print'} onClick={() => setSheet('print')}>Print</CustomButton>
      </Box>
      {receipt && sheet && (
        <PrintSheet
          title={`Receipt ${receipt.receipt_number ?? ''}`.trim()}
          heading="Payment Receipt"
          thanks={RECEIPT_THANKS}
          action={sheet}
          onDone={(ok) => {
            setSheet(null);
            if (!ok) onError('Could not generate the PDF. Please try again.');
          }}
        >
          <CollectionReceiptDocument receipt={receipt} />
        </PrintSheet>
      )}
    </CustomDialog>
  );
}
