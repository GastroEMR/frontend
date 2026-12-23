import { useState, type MouseEvent } from 'react';
import { Box } from '@mui/material';
import {
  ACTIONS_COLUMN_WIDTH, CustomButton, CustomCheckbox, DataTable, MaterialSymbol, type DataTableColumn,
} from '../../../../components/common';
import type { ChartLedgerEntry, VisitLedger } from '../../../../sdk/schemas';
import { palette } from '../../../../theme/palette';
import { AppointmentTypeCell, DASH, leftNumericCellSx, money, summaryWallet, visitLedgerKey, visitLedgerLabel } from '../../../billing';
import { Clip } from './chart-primitives';

/** A control inside a row acts on its own: its click does not also open or close the row. */
const stop = (event: MouseEvent) => event.stopPropagation();
const ownClickSx = { display: 'inline-flex' };

/**
 * The patient's ledger by appointment (the chart's Billing → Ledger): a table with one row per visit — its date
 * of service, visit type and provider, what was charged, what came off, and what is still owed. A row expands
 * onto the visit's own transactions. Each can be downloaded on its own; ticked together they print one visit
 * to a page. The last row, "No Appointment", holds what belongs to no visit (an invoice made without one,
 * unapplied credit).
 */
export default function LedgerVisits({ ledgers, columns, isLoading, isError, picked, onPick, onDownload, busy }: {
  ledgers: VisitLedger[];
  /** The transactions table's columns, as the flat ledger showed them. */
  columns: DataTableColumn<ChartLedgerEntry>[];
  isLoading: boolean;
  isError: boolean;
  /** The ticked visits' keys (`visitLedgerKey`). */
  picked: string[];
  onPick: (keys: string[]) => void;
  /** Download one visit's ledger. */
  onDownload: (key: string) => void;
  /** A PDF is being made: the downloads wait. */
  busy: boolean;
}) {
  const [expanded, setExpanded] = useState<string[]>([]);
  const toggle = (key: string) => setExpanded((open) => (open.includes(key) ? open.filter((k) => k !== key) : [...open, key]));
  const keys = ledgers.map(visitLedgerKey);
  const allPicked = keys.length > 0 && picked.length === keys.length;

  const visitColumns: DataTableColumn<VisitLedger>[] = [
    {
      id: 'select', width: 48,
      label: (
        <CustomCheckbox
          showText={false}
          aria-label="Select all visits"
          checked={allPicked}
          indeterminate={!allPicked && picked.length > 0}
          disabled={!keys.length}
          onChange={() => onPick(allPicked ? [] : keys)}
        />
      ),
      render: (r) => {
        const key = visitLedgerKey(r);
        return (
          <Box sx={ownClickSx} onClick={stop}>
            <CustomCheckbox
              showText={false}
              aria-label={`Select the ${visitLedgerLabel(r)} ledger`}
              checked={picked.includes(key)}
              onChange={() => onPick(picked.includes(key) ? picked.filter((k) => k !== key) : [...picked, key])}
            />
          </Box>
        );
      },
    },
    {
      id: 'expand', label: '', width: 48,
      render: (r) => {
        const open = expanded.includes(visitLedgerKey(r));
        return (
          <Box sx={ownClickSx} onClick={stop}>
            <CustomButton
              variant="text"
              size="sm"
              aria-label={open ? 'Hide transactions' : 'Show transactions'}
              icon={<MaterialSymbol name="chevron_right" size={18} sx={{ transform: open ? 'rotate(90deg)' : 'none', transition: 'transform 150ms' }} />}
              onClick={() => toggle(visitLedgerKey(r))}
            />
          </Box>
        );
      },
    },
    { id: 'dos', label: 'Date of Service', width: 150, render: (r) => visitLedgerLabel(r) },
    {
      id: 'type', label: 'Appointment Type', width: 220, cellSx: { maxWidth: 0 },
      // Money tied to no visit: an invoice made without an appointment, credit not yet applied.
      render: (r) => (r.appointment_type?.name ? <AppointmentTypeCell type={r.appointment_type} /> : r.appointment ? DASH : 'Not tied to a visit'),
    },
    { id: 'provider', label: 'Provider', render: (r) => <Clip text={r.provider || DASH} maxWidth={220} /> },
    { id: 'entries', label: 'Transactions', width: 120, cellSx: leftNumericCellSx, render: (r) => r.entries.length },
    { id: 'charges', label: 'Charges ($)', width: 130, cellSx: leftNumericCellSx, render: (r) => money(r.summary.total_charges) },
    { id: 'insurancePaid', label: 'Insurance Paid ($)', width: 160, cellSx: leftNumericCellSx, render: (r) => money(r.summary.insurance_paid) },
    { id: 'payments', label: 'Patient Paid ($)', width: 140, cellSx: leftNumericCellSx, render: (r) => money(r.summary.patient_paid) },
    { id: 'adjustments', label: 'Adjustments ($)', width: 150, cellSx: leftNumericCellSx, render: (r) => money(r.summary.total_adjustments) },
    { id: 'wallet', label: 'Wallet ($)', width: 130, cellSx: leftNumericCellSx, render: (r) => money(summaryWallet(r.summary).toFixed(2)) },
    { id: 'balance', label: 'Due Balance ($)', width: 170, cellSx: leftNumericCellSx, render: (r) => money(r.summary.balance) },
    {
      id: 'actions', label: '', align: 'right', width: ACTIONS_COLUMN_WIDTH,
      render: (r) => (
        <Box sx={ownClickSx} onClick={stop}>
          <CustomButton
            variant="text"
            size="sm"
            tooltip="Download"
            aria-label={`Download the ${visitLedgerLabel(r)} ledger`}
            icon={<MaterialSymbol name="download" size={18} />}
            disabled={busy}
            onClick={() => onDownload(visitLedgerKey(r))}
          />
        </Box>
      ),
    },
  ];

  return (
    <DataTable<VisitLedger>
      fillHeight
      ariaLabel="Patient ledger by appointment"
      columns={visitColumns}
      rows={ledgers}
      getRowKey={visitLedgerKey}
      loading={isLoading}
      error={isError}
      minWidth={1650}
      // The whole row opens it; the checkbox, chevron and Download act on their own.
      onRowClick={(r) => toggle(visitLedgerKey(r))}
      renderExpanded={(r) => (expanded.includes(visitLedgerKey(r)) ? (
        <Box sx={{ p: 1 }} onClick={stop}>
          <DataTable<ChartLedgerEntry>
            ariaLabel={`${visitLedgerLabel(r)} transactions`}
            columns={columns}
            rows={r.entries}
            getRowKey={(e) => `${e.kind}-${e.invoice ?? e.payment ?? e.claim}-${e.remittance ?? ''}-${e.date}-${e.credit}-${e.charge}-${e.insurance}-${e.description}`}
            minWidth={1000}
          />
        </Box>
      ) : null)}
      expandedCellSx={{ backgroundColor: palette.secondary['10'] }}
    />
  );
}
