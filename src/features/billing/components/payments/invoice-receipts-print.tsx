import { useEffect } from 'react';
import { useQueries } from '@tanstack/react-query';
import { Box } from '@mui/material';
import { formatDate, formatDateTime } from '../../../../lib/formatters';
import { billingPaymentsRetrieve, getBillingPaymentsRetrieveQueryKey } from '../../../../sdk/billing-payments';
import type { InvoiceDetail } from '../../../../sdk/schemas';
import { useInvoiceDetail } from '../../hooks/use-invoices';
import { DASH, money } from '../billing-format';
import { PAYMENT_METHOD_LABEL, allocationAt } from './payment-schema';
import PrintSheet, { SheetDetails, SheetTotalLine, type SheetAction } from './print-sheet';
import { sheetSectionTitleSx, sheetTableSx } from './print-sheet-styles';
import { RECEIPT_THANKS, type ReceiptPayment } from './receipt-dialog';

const usd = (value: string) => money(Number(value).toFixed(2), { symbol: true });

/**
 * One consolidated receipt for an invoice: every payment made on it, oldest first, as rows of one table.
 * The row menu's and the invoice
 * page's Download Receipts, where nothing is loaded yet.
 */
export default function InvoiceReceiptsPrint({ uuid, action = 'download', onDone }: { uuid: string; action?: SheetAction; onDone: (ok: boolean) => void }) {
  const { invoice, isError } = useInvoiceDetail(uuid);
  const allocations = [...(invoice?.allocations ?? [])].sort((a, b) => a.payment.received_at.localeCompare(b.payment.received_at));
  // The full payment carries the card and who collected it; one fetch per payment, shared across allocations.
  const paymentIds = [...new Set(allocations.map((a) => a.payment.uuid))];
  const payments = useQueries({
    queries: paymentIds.map((id) => ({ queryKey: getBillingPaymentsRetrieveQueryKey(id), queryFn: () => billingPaymentsRetrieve(id) })),
  });
  const failed = isError || payments.some((r) => r.isError);
  useEffect(() => {
    if (failed) onDone(false);
  }, [failed, onDone]);

  if (!invoice || payments.some((r) => !r.data)) return null;
  return (
    <PrintSheet
      title={`Receipts ${invoice.invoice_number ?? ''}`.trim()}
      heading="Payment Receipt"
      thanks={RECEIPT_THANKS}
      action={action}
      onDone={onDone}
    >
      <InvoiceReceiptsDocument invoice={invoice} payments={new Map(payments.map((r) => [r.data!.data.uuid, r.data!.data]))} />
    </PrintSheet>
  );
}

/**
 * The consolidated receipt's body: the patient and the invoice once, then every payment on the invoice as one row of
 * one table, oldest first, with its receipt number and what it put on this invoice.
 */
export function InvoiceReceiptsDocument({ invoice, payments }: {
  invoice: InvoiceDetail;
  payments: Map<string, ReceiptPayment>;
}) {
  const rows = [...invoice.allocations]
    .sort((a, b) => allocationAt(a).localeCompare(allocationAt(b)))
    .flatMap((allocation) => {
      const payment = payments.get(allocation.payment.uuid);
      return payment ? [{ allocation, payment }] : [];
    });
  const first = rows[0]?.payment;
  // What the wallet paid on this invoice, beside what was paid by cash / card / cheque (released lines count for neither).
  const live = rows.filter(({ allocation }) => !allocation.released_at);
  const applied = live.reduce((sum, { allocation }) => sum + Number(allocation.amount), 0);
  const fromWallet = live.filter(({ allocation }) => allocation.from_credit).reduce((sum, { allocation }) => sum + Number(allocation.amount), 0);
  return (
    <>
      {first && (
        <SheetDetails
          left={[
            ['Patient Name', first.patient.name],
            ['MRN', first.patient.mrn],
            ['Date of Birth', formatDate(first.patient.dob)],
          ]}
          right={[
            ['Invoice #', invoice.invoice_number ?? DASH],
            ['Service Date', invoice.service_date ? formatDate(invoice.service_date) : DASH],
            ['Invoice Amount', usd(invoice.total)],
            ['Invoice Due', usd(invoice.balance)],
          ]}
        />
      )}
      <Box sx={sheetSectionTitleSx}>Payments</Box>
      <Box component="table" sx={sheetTableSx}>
        <thead>
          <tr>
            <th>Receipt #</th><th>Payment Date</th><th>Payment Method</th><th>Reference #</th><th>Collected By</th>
            <th className="num">Amount Applied</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(({ allocation, payment }) => (
            <tr key={allocation.uuid}>
              <td className="strong">
                {payment.receipt_number ?? DASH}
                {allocation.released_at && <div className="muted">Cancelled, held as credit</div>}
              </td>
              <td>{formatDateTime(allocationAt(allocation))}</td>
              {/* Paid from the wallet: the money was already taken; this line is the wallet, not the original method. */}
              {allocation.from_credit ? (
                <>
                  <td>
                    Wallet
                    <div className="muted">From receipt {payment.receipt_number ?? DASH} · {PAYMENT_METHOD_LABEL[payment.method]}, {formatDate(payment.received_at)}</div>
                  </td>
                  <td>{DASH}</td>
                </>
              ) : (
                <>
                  <td>
                    {PAYMENT_METHOD_LABEL[payment.method]}
                    {payment.card && <div className="muted">{payment.card.brand} •••• {payment.card.last_four}</div>}
                  </td>
                  <td>{payment.reference || DASH}</td>
                </>
              )}
              <td>{payment.collected_by || DASH}</td>
              <td className="num">{usd(allocation.amount)}</td>
            </tr>
          ))}
          {!rows.length && <tr><td colSpan={6} className="muted">No payments on this invoice.</td></tr>}
        </tbody>
      </Box>
      {fromWallet > 0 && (
        <Box sx={{ mt: 2, mb: 2, display: 'flex', flexDirection: 'column', gap: 0.5, '& > *': { width: 'fit-content' } }}>
          <SheetTotalLine label="Paid by Cash / Card / Cheque" value={usd((applied - fromWallet).toFixed(2))} />
          <SheetTotalLine label="Paid from Wallet" value={usd(fromWallet.toFixed(2))} />
        </Box>
      )}
    </>
  );
}
