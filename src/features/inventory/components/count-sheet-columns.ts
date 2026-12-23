import type { CsvColumn } from '../../../lib/csv';
import { formatDateTime } from '../../../lib/formatters';
import { formatStrength } from '../constants/inventory-constants';
import type { CountSheetRow } from '../types';

/**
 * One column of the sheet as a document — on paper or in a CSV file.
 *
 * Read from the *saved* row only: what the server holds, never what is
 * half-typed in a box. A missing figure or name is `null`, which the CSV
 * writes as an empty cell and the print sheet as a dash.
 */
export interface SheetColumn extends CsvColumn<CountSheetRow> {
  /** A figure: centred and unwrapped on paper. */
  num?: boolean;
}

const yesNo = (value: boolean) => (value ? 'Yes' : 'No');
const stamp = (value: string | null) => (value ? formatDateTime(value) : null);

/** What fits across a sheet of paper. */
export const PRINT_COLUMNS: SheetColumn[] = [
  {
    header: 'Medication',
    value: (row) => `${row.medicationName} ${formatStrength(row.medicationStrength, row.unit)}`.trim(),
  },
  { header: 'Unit', value: (row) => row.unit },
  { header: 'Start Count', value: (row) => row.startCount, num: true },
  { header: 'Added', value: (row) => row.added, num: true },
  { header: 'Given', value: (row) => row.given, num: true },
  { header: 'Given By', value: (row) => row.givenBy || null },
  { header: 'Wasted', value: (row) => row.wasted, num: true },
  { header: 'Witness', value: (row) => row.witness || null },
  { header: 'Expected End', value: (row) => row.expectedEnd, num: true },
  { header: 'End Count', value: (row) => row.endCount, num: true },
  { header: 'Discrepancy', value: (row) => row.discrepancy, num: true },
  { header: 'Confirmed', value: (row) => yesNo(row.lockedAt !== null) },
];

/**
 * Every saved field: the print columns first, then the rest of the record.
 * Not `note` — the sheet has no box for it, so the column was always empty.
 */
export const CSV_COLUMNS: SheetColumn[] = [
  ...PRINT_COLUMNS,
  { header: 'Category', value: (row) => row.medicationCategory || null },
  { header: 'Active', value: (row) => yesNo(row.medicationIsActive) },
  { header: 'Count Date', value: (row) => row.countDate },
  { header: 'Filed', value: (row) => yesNo(row.filed) },
  { header: 'Start Nurse 1', value: (row) => row.startNurse1 || null },
  { header: 'Start Nurse 2', value: (row) => row.startNurse2 || null },
  { header: 'Start Confirmed At', value: (row) => stamp(row.startConfirmedAt) },
  { header: 'End Nurse 1', value: (row) => row.endNurse1 || null },
  { header: 'End Nurse 2', value: (row) => row.endNurse2 || null },
  { header: 'End Confirmed At', value: (row) => stamp(row.endConfirmedAt) },
  { header: 'Locked At', value: (row) => stamp(row.lockedAt) },
  { header: 'Locked By', value: (row) => row.lockedBy || null },
];
