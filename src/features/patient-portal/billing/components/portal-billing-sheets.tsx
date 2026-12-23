import { useEffect } from 'react';
import { Box } from '@mui/material';
import { useQueries } from '@tanstack/react-query';
import { versionedPath } from '../../../../hooks/use-object-url';
import {
  getPatientPortalAppointmentsLetterheadLogoRetrieveUrl,
  usePatientPortalAppointmentsLetterheadRetrieve,
} from '../../../../sdk/patient-portal-appointments';
import {
  getPatientPortalBillingPaymentsRetrieveQueryKey,
  patientPortalBillingPaymentsRetrieve,
  usePatientPortalBillingPaymentsRetrieve,
  usePatientPortalBillingStatementsRetrieve,
} from '../../../../sdk/patient-portal-billing';
import { formatDate, formatDateTime, formatMoney } from '../../../../lib/formatters';
import {
  DASH, InvoiceDocument, InvoiceReceiptsDocument, PAYMENT_METHOD_LABEL, PAYMENT_REASON_LABEL, PrintSheetFrame, ReceiptDocument, RECEIPT_THANKS,
  SheetDetails, SheetSummary, sheetSectionTitleSx, sheetTableSx, type ReceiptPayment, type SheetAction, type SheetLetterhead,
} from '../../../billing';
import { fromApiPrintConfiguration, LetterheadBand } from '../../../settings';
import { invoiceStatementEntries } from '../utils/billing-labels';

/** The practice's letterhead as the portal reads it (the visit summary's), for the billing PDFs. */
function usePortalLetterhead(): SheetLetterhead {
  const letterhead = usePatientPortalAppointmentsLetterheadRetrieve({ query: { staleTime: 5 * 60_000 } });
  const data = letterhead.data?.status === 200 ? letterhead.data.data : null;
  const config = data?.config ? fromApiPrintConfiguration(data.config) : null;
  const logoPath = config?.logoUrl && config.layout !== 'text_only'
    ? versionedPath(getPatientPortalAppointmentsLetterheadLogoRetrieveUrl(), config.logoUrl)
    : null;
  return {
    config,
    isLoading: letterhead.isLoading,
    logoPath,
    header: (logoSrc) => <LetterheadBand config={config} logoSrc={logoSrc} fieldValues={data?.practice_lines ?? {}} />,
  };
}

interface SheetProps { uuid: string; action: SheetAction; onDone: (ok: boolean) => void }

/** Tells the page when a read the PDF needs failed. */
function useFailed(failed: boolean, onDone: (ok: boolean) => void) {
  useEffect(() => {
    if (failed) onDone(false);
  }, [failed, onDone]);
}

/** One statement (invoice) as the practice's invoice PDF. */
export function StatementSheet({ uuid, action, onDone }: SheetProps) {
  const letterhead = usePortalLetterhead();
  const query = usePatientPortalBillingStatementsRetrieve(uuid);
  useFailed(query.isError, onDone);
  const invoice = query.data?.status === 200 ? query.data.data : null;
  if (!invoice) return null;
  return (
    <PrintSheetFrame letterhead={letterhead} title={`Invoice ${invoice.invoice_number ?? ''}`.trim()} heading="Invoice" action={action} onDone={onDone}
      thanks="Thank you for choosing our practice. Questions about this invoice? Message our billing office.">
      <InvoiceDocument invoice={invoice} />
    </PrintSheetFrame>
  );
}

/** One statement's own activity (KAN-2552): its charge, the payments and adjustments on it, and what it still owes. */
export function InvoiceStatementSheet({ uuid, action, onDone }: SheetProps) {
  const letterhead = usePortalLetterhead();
  const query = usePatientPortalBillingStatementsRetrieve(uuid);
  useFailed(query.isError, onDone);
  const invoice = query.data?.status === 200 ? query.data.data : null;
  if (!invoice) return null;
  const entries = invoiceStatementEntries(invoice);
  const due = String(entries[entries.length - 1].balance);
  return (
    <PrintSheetFrame letterhead={letterhead} title={`Statement ${invoice.invoice_number ?? ''}`.trim()} heading="Statement" action={action} onDone={onDone}
      thanks="Thank you for choosing our practice. Questions about this statement? Message our billing office.">
      <SheetDetails
        left={[['Patient Name', invoice.patient.name], ['MRN', invoice.patient.mrn], ['Date of Birth', formatDate(invoice.patient.dob)]]}
        right={[
          ['Statement #', invoice.invoice_number ?? DASH],
          ['Date of Service', invoice.service_date ? formatDate(invoice.service_date) : DASH],
          ['Due Date', formatDate(invoice.due_date)],
          ['Amount Due', owed(due)],
        ]}
      />
      <Box sx={sheetSectionTitleSx}>Statement Activity</Box>
      <Box component="table" sx={sheetTableSx}>
        <thead>
          <tr>
            <th>Date</th><th>Description</th><th>Reference</th>
            <th className="num">Charges</th><th className="num">Payments / Credits</th><th className="num">Balance</th>
          </tr>
        </thead>
        <tbody>
          {entries.map((entry, index) => (
            <tr key={`${entry.reference}-${entry.date}-${index}`}>
              <td>{formatDate(entry.date)}</td>
              <td>{entry.description}</td>
              <td>{entry.reference || DASH}</td>
              <td className="num">{entry.charge ? usd(entry.charge) : ''}</td>
              <td className="num">{entry.credit ? usd(entry.credit) : ''}</td>
              <td className="num">{owed(String(entry.balance))}</td>
            </tr>
          ))}
        </tbody>
      </Box>
    </PrintSheetFrame>
  );
}

/** One payment's receipt PDF. */
export function ReceiptSheet({ uuid, action, onDone }: SheetProps) {
  const letterhead = usePortalLetterhead();
  const query = usePatientPortalBillingPaymentsRetrieve(uuid);
  useFailed(query.isError, onDone);
  const payment = query.data?.status === 200 ? query.data.data : null;
  if (!payment) return null;
  return (
    <PrintSheetFrame letterhead={letterhead} title={`Receipt ${payment.receipt_number ?? ''}`.trim()} heading="Payment Receipt"
      thanks={RECEIPT_THANKS} action={action} onDone={onDone}>
      <ReceiptDocument payment={payment} />
    </PrintSheetFrame>
  );
}

/** Several payments as one receipt: the patient once, then every payment as a row of one table, oldest first. */
function SelectedReceiptsDocument({ payments }: { payments: ReceiptPayment[] }) {
  const rows = [...payments].sort((a, b) => a.received_at.localeCompare(b.received_at));
  const { patient } = rows[0];
  const total = rows.reduce((sum, p) => sum + Number(p.amount), 0);
  return (
    <>
      <SheetDetails
        left={[['Patient Name', patient.name], ['MRN', patient.mrn], ['Date of Birth', formatDate(patient.dob)]]}
        right={[['Receipts', String(rows.length)], ['Total Paid', usd(total)]]}
      />
      <Box sx={sheetSectionTitleSx}>Payments</Box>
      <Box component="table" sx={sheetTableSx}>
        <thead>
          <tr>
            <th>Receipt #</th><th>Payment Date</th><th>Payment Method</th><th>Reason</th><th>Provider</th><th>Applied To</th>
            <th className="num">Amount</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((p) => (
            <tr key={p.uuid}>
              <td className="strong">{p.receipt_number ?? DASH}</td>
              <td>{formatDateTime(p.received_at)}</td>
              <td>
                {PAYMENT_METHOD_LABEL[p.method]}
                {p.card && <div className="muted">{p.card.brand} •••• {p.card.last_four}</div>}
              </td>
              <td>{PAYMENT_REASON_LABEL[p.reason]}</td>
              <td>{p.provider_name || p.appointment?.provider_name || DASH}</td>
              <td>{p.allocations.length ? p.allocations.map((a) => <div key={`${a.invoice}-${a.amount}`}>{a.invoice_number} · {usd(a.amount)}</div>) : 'Account credit'}</td>
              <td className="num">{usd(p.amount)}</td>
            </tr>
          ))}
        </tbody>
      </Box>
      <SheetSummary items={[['Total Paid', usd(total)]]} />
    </>
  );
}

/** The payments ticked in Payment History in one PDF: one payment is its own receipt, several share one table. */
export function SelectedReceiptsSheet({ uuids, action, onDone }: { uuids: string[]; action: SheetAction; onDone: (ok: boolean) => void }) {
  const letterhead = usePortalLetterhead();
  const payments = useQueries({
    queries: uuids.map((id) => ({ queryKey: getPatientPortalBillingPaymentsRetrieveQueryKey(id), queryFn: () => patientPortalBillingPaymentsRetrieve(id) })),
  });
  useFailed(payments.some((p) => p.isError), onDone);
  const loaded = payments.flatMap((p) => (p.data?.status === 200 ? [p.data.data] : []));
  if (!loaded.length || loaded.length !== uuids.length) return null;
  return (
    <PrintSheetFrame letterhead={letterhead} title={loaded.length === 1 ? `Receipt ${loaded[0].receipt_number ?? ''}`.trim() : 'Receipts'}
      heading="Payment Receipt" thanks={RECEIPT_THANKS} action={action} onDone={onDone}>
      {loaded.length === 1 ? <ReceiptDocument payment={loaded[0]} /> : <SelectedReceiptsDocument payments={loaded} />}
    </PrintSheetFrame>
  );
}

/** Every payment on one statement as one consolidated receipt PDF. */
export function StatementReceiptsSheet({ uuid, action, onDone }: SheetProps) {
  const letterhead = usePortalLetterhead();
  const query = usePatientPortalBillingStatementsRetrieve(uuid);
  const invoice = query.data?.status === 200 ? query.data.data : null;
  const ids = [...new Set((invoice?.allocations ?? []).map((a) => a.payment.uuid))];
  const payments = useQueries({
    queries: ids.map((id) => ({ queryKey: getPatientPortalBillingPaymentsRetrieveQueryKey(id), queryFn: () => patientPortalBillingPaymentsRetrieve(id) })),
  });
  useFailed(query.isError || payments.some((p) => p.isError), onDone);
  if (!invoice || payments.some((p) => p.data?.status !== 200)) return null;
  const byUuid = new Map(payments.flatMap((p) => (p.data?.status === 200 ? [[p.data.data.uuid, p.data.data] as const] : [])));
  return (
    <PrintSheetFrame letterhead={letterhead} title={`Receipts ${invoice.invoice_number ?? ''}`.trim()} heading="Payment Receipt"
      thanks={RECEIPT_THANKS} action={action} onDone={onDone}>
      <InvoiceReceiptsDocument invoice={invoice} payments={byUuid} />
    </PrintSheetFrame>
  );
}

const usd = (value: string | number) => formatMoney(Number(value), { symbol: true });
/** A balance below zero is money the patient has on file, said as credit rather than a minus sign. */
const owed = (value: string) => (Number(value) < 0 ? `${usd(-Number(value))} credit` : usd(value));
