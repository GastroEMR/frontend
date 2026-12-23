import { formatDate } from '../../../../lib/formatters';
import type { ChartLedgerEntry, ChartLedgerSummary, VisitLedger } from '../../../../sdk/schemas';
import { Box } from '@mui/material';
import dayjs from '../../../../lib/dayjs';
import { DASH, money } from '../billing-format';
import PrintSheet, { SheetDetails, SheetSummary, type SheetAction } from './print-sheet';
import { sheetSectionTitleSx, sheetTableSx } from './print-sheet-styles';
import { visitLedgerLabel } from './visit-ledger';
import { isMemo, ledgerKindOf, summaryWallet, walletOf } from './ledger-kind';

const usd = (value: string) => money(value, { symbol: true });

/** The summary band under a ledger: the totals, then what is owed (or held as credit). */
const summaryItems = (summary: ChartLedgerSummary): [string, string][] => {
  const balance = Number(summary.balance);
  return [
    ['Total Charges', usd(summary.total_charges)],
    ['Insurance Paid', usd(summary.insurance_paid)],
    ['Patient Paid', usd(summary.patient_paid)],
    ['Adjustments', usd(summary.total_adjustments)],
    balance < 0 ? ['Credit on File', usd(String(-balance))] : ['Balance Due', usd(summary.balance)],
    ['Wallet', usd(summaryWallet(summary).toFixed(2))],
  ];
};

/** A row's wallet movement on paper: +in, −out, a memo (a copay credited, already counted) in brackets. */
const walletText = (entry: ChartLedgerEntry) => {
  const value = walletOf(entry);
  if (!value) return DASH;
  const shown = `${value > 0 ? '+' : '−'}${usd(Math.abs(value).toFixed(2))}`;
  return isMemo(entry) ? `(${shown})` : shown;
};

/** A ledger's transactions on paper: oldest first, the way a statement reads down to today's balance. */
function LedgerTable({ entries }: { entries: ChartLedgerEntry[] }) {
  return (
    <>
      <Box sx={sheetSectionTitleSx}>Transactions</Box>
      <Box component="table" sx={sheetTableSx}>
        <thead>
          <tr>
            <th>Date</th><th>Type</th><th>Description</th><th>Reference</th>
            <th className="num">Charges</th><th className="num">Credits</th><th className="num">Wallet</th><th className="num">Due Balance</th>
          </tr>
        </thead>
        <tbody>
          {[...entries].reverse().map((e, i) => (
            <tr key={i}>
              <td>{formatDate(e.date)}</td>
              <td className="strong">{ledgerKindOf(e)}</td>
              <td>{e.description}</td>
              <td>{e.reference || DASH}</td>
              <td className="num">{Number(e.charge) ? usd(e.charge) : DASH}</td>
              <td className="num">{Number(e.credit) ? usd(e.credit) : DASH}</td>
              <td className="num">{walletText(e)}</td>
              <td className="num">{usd(e.balance)}</td>
            </tr>
          ))}
        </tbody>
      </Box>
    </>
  );
}

/**
 * The patient's ledger as a statement on the practice letterhead (the chart's Billing → Ledger), printed or
 * saved as a PDF.
 */
export default function LedgerPrint({ patient, summary, entries, action, onDone }: {
  patient: { name: string; mrn: string };
  summary: ChartLedgerSummary;
  /** As the API sends them: newest first. */
  entries: ChartLedgerEntry[];
  action: SheetAction;
  onDone: (ok: boolean) => void;
}) {
  return (
    <PrintSheet
      title={`Patient Ledger - ${patient.name}`}
      heading="Patient Ledger"
      thanks="Questions about this statement? Contact our billing office."
      action={action}
      onDone={onDone}
    >
      <SheetDetails
        left={[['Patient', patient.name], ['MRN', patient.mrn]]}
        right={[['Statement Date', formatDate(dayjs().format('YYYY-MM-DD'))], ['Entries', String(entries.length)]]}
      />
      <LedgerTable entries={entries} />
      <SheetSummary items={summaryItems(summary)} />
    </PrintSheet>
  );
}

/**
 * The ledger by appointment (the chart's Billing → Ledger): one visit's ledger, or several picked together —
 * each on its own page, under the letterhead, with its own transactions and balance.
 */
export function VisitLedgerPrint({ patient, ledgers, action, onDone }: {
  patient: { name: string; mrn: string };
  ledgers: VisitLedger[];
  action: SheetAction;
  onDone: (ok: boolean) => void;
}) {
  const one = ledgers.length === 1 ? ledgers[0] : null;
  return (
    <PrintSheet
      title={one ? `Visit Ledger - ${patient.name} - ${visitLedgerLabel(one)}` : `Visit Ledgers - ${patient.name}`}
      heading="Patient Ledger"
      thanks="Questions about this statement? Contact our billing office."
      action={action}
      onDone={onDone}
      pages={ledgers.map((ledger) => (
        <>
          <SheetDetails
            left={[['Patient', patient.name], ['MRN', patient.mrn], ['Statement Date', formatDate(dayjs().format('YYYY-MM-DD'))]]}
            right={[
              ['Date of Service', visitLedgerLabel(ledger)],
              ['Visit', ledger.appointment_type?.name || DASH],
              ['Provider', ledger.provider || DASH],
            ]}
          />
          <LedgerTable entries={ledger.entries} />
          <SheetSummary items={summaryItems(ledger.summary)} />
        </>
      ))}
    />
  );
}
