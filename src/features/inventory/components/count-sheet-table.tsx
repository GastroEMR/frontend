import { Box } from '@mui/material';
import type { Control } from 'react-hook-form';
import { DataTable, Paginator, type DataTableColumn } from '../../../components/common';
import { palette } from '../../../theme/palette';
import { useCan } from '../../auth/hooks/use-permissions';
import { discrepancy, expectedEnd } from './count-arithmetic';
import {
  CountFigureCell,
  CountFigureWithPerson,
  CountMedicationCell,
  CountRowActionCell,
  DiscrepancyChip,
} from './count-row-form';
import type { CountRowValues, CountSheetValues } from './count-schema';
import type { CountSheetRow } from '../types';

export interface CountSheetTableProps {
  /** The rows on show — one page of them. */
  rows: CountSheetRow[];
  /**
   * Every line confirmed. The paired columns then head both halves — a locked
   * line shows a bare name beside a bare figure, and the placeholder that
   * said which was which is gone with the box.
   */
  sheetLocked: boolean;
  /**
   * Where this page starts in the full sheet.
   *
   * Only the fallback now: a cell finds its form row by `medicationId` (see
   * `fieldIndex`), because the two lists can disagree for a render and a
   * position is then the wrong drug. This is what it falls back to for a row
   * the form has not caught up with yet.
   */
  rowOffset: number;
  /**
   * The whole sheet as the form holds it: the arithmetic follows the typing,
   * and this is the list a row's field path is found in.
   */
  values: CountRowValues[];
  page: number;
  totalPages: number;
  totalRows: number;
  rowsPerPage: number;
  onPageChange: (event: React.ChangeEvent<unknown> | null, page: number) => void;
  onRowsPerPageChange: (rowsPerPage: number) => void;
  control: Control<CountSheetValues>;
  loading: boolean;
  error?: boolean;
  /** Which row is mid-save, so only its buttons spin. */
  savingId: string | null;
  /** The drug to save — never a position; the two lists can disagree. */
  onSaveRow: (medicationId: string) => void;
  onEditMedication: (row: CountSheetRow) => void;
  onDeleteMedication: (row: CountSheetRow) => void;
  /** The name was clicked: show who the day's doses went to. */
  onOpenMedication: (row: CountSheetRow) => void;
}

const numericCellSx = { fontVariantNumeric: 'tabular-nums' as const };

/* Inputs hang from the top of the cell: an error line under one box grows the
   row, and the table's default middle alignment would then lift every other
   box on the line out of step with it. `!important` beats DataTable's own
   `.MuiTableCell-body` rule. */
const inputCellSx = { verticalAlign: 'top !important' };

/**
 * The daily count sheet. **The row is a form, not a record.**
 *
 * Nothing is pre-filled from clinical records on purpose: a count that opens
 * holding the answer is a count nobody makes. The one figure carried in is the
 * start, from the last confirmed day — because it was counted, by the shift
 * that handed the drawer over.
 */
export default function CountSheetTable({
  rows,
  sheetLocked,
  rowOffset,
  values,
  page,
  totalPages,
  totalRows,
  rowsPerPage,
  onPageChange,
  onRowsPerPageChange,
  control,
  loading,
  error,
  savingId,
  onSaveRow,
  onEditMedication,
  onDeleteMedication,
  onOpenMedication,
}: CountSheetTableProps) {
  // Without it the Wasted / Witness pair reads like a confirmed line — text, not boxes.
  const canRecordWaste = useCan('inventory.record_waste');

  /* The figure half is 72px wide (`CountFigureWithPerson`), so the headings
     sit over the values they name. */
  const pairedHeader = (figure: string, person: string, asText = sheetLocked) =>
    asText ? (
      <Box sx={{ display: 'flex', gap: 1 }}>
        <Box sx={{ width: 72, flexShrink: 0, textAlign: 'center' }}>{figure}</Box>
        <Box sx={{ flex: 1, minWidth: 0 }}>{person}</Box>
      </Box>
    ) : (
      figure
    );

  /** The row as the boxes currently read, falling back to the server's copy. */
  const figuresAt = (index: number): CountRowValues | undefined => values[index];

  /**
   * Which form row this drug's boxes belong to — found by the drug, not by
   * where it happens to sit on the page.
   *
   * The two lists can disagree for a render. The table takes a slice of the
   * fetched rows immediately; the form takes the same rows through RHF's
   * `values` with `keepDirtyValues`, which re-applies on its own schedule and
   * holds a dirty row at the index it already had. Adding a medication from
   * this very screen refetches a sheet with one more row in the middle of it,
   * so from that moment `rowOffset + index` addressed the neighbouring drug:
   * the figures were typed into the row below, the spinner appeared on the row
   * above, and Save filed one drug's count against another.
   *
   * `medicationId` is the identity in both lists, so matching on it cannot
   * drift. The positional answer stays as the fallback for the one render
   * where a brand-new drug is on the page before it is in the form — no worse
   * than what this replaces, and gone by the next render.
   */
  const fieldIndex = (row: CountSheetRow, index: number) => {
    const found = values.findIndex((value) => value?.medicationId === row.medicationId);
    return found >= 0 ? found : rowOffset + index;
  };

  const columns: DataTableColumn<CountSheetRow>[] = [
    {
      id: 'medication',
      label: 'Medication',
      width: 260,
      // Pinned: the name is what tells you which row you are on, and it must
      // not scroll away from the figures it belongs to.
      headSx: {
        position: { xs: 'static', sm: 'sticky' },
        left: 0,
        zIndex: 3,
        borderRight: `1px solid ${palette.stroke['03']}`,
      },
      cellSx: {
        // Pinned from sm up; on a phone the name takes too much of the screen to keep in place.
        position: { xs: 'static', sm: 'sticky' },
        left: 0,
        zIndex: 1,
        // Opaque, so the figures scroll underneath it rather than through it.
        backgroundColor: palette.solid.white,
        borderRight: `1px solid ${palette.stroke['03']}`,
      },
      render: (row) => (
        <CountMedicationCell
          row={row}
          onEdit={onEditMedication}
          onDelete={onDeleteMedication}
          onOpen={onOpenMedication}
        />
      ),
    },
    {
      id: 'start',
      label: 'Start Count',
      width: 120,
      cellSx: inputCellSx,
      render: (row, index) => (
        <CountFigureCell
          control={control}
          index={fieldIndex(row, index)}
          field="start"
          medication={row.medicationName}
          label="Start Count"
          locked={row.lockedAt !== null}
          disabled={!row.medicationIsActive}
          text={row.startCount === null ? '—' : String(row.startCount)}
        />
      ),
    },
    {
      id: 'added',
      label: 'Added',
      width: 110,
      cellSx: inputCellSx,
      render: (row, index) => (
        <CountFigureCell
          control={control}
          index={fieldIndex(row, index)}
          field="added"
          medication={row.medicationName}
          label="Added"
          locked={row.lockedAt !== null}
          disabled={!row.medicationIsActive}
          text={String(row.added)}
        />
      ),
    },
    {
      id: 'given',
      label: pairedHeader('Given', 'Given By'),
      width: 260,
      cellSx: inputCellSx,
      render: (row, index) => (
        <CountFigureWithPerson
          control={control}
          index={fieldIndex(row, index)}
          figure="given"
          person="givenBy"
          medication={row.medicationName}
          figureLabel="Given"
          personLabel="Given By"
          personPlaceholder="Given by"
          locked={row.lockedAt !== null}
          disabled={!row.medicationIsActive}
          figureText={String(row.given)}
          personText={row.givenBy}
        />
      ),
    },
    {
      id: 'wasted',
      label: pairedHeader('Wasted', 'Witness', sheetLocked || !canRecordWaste),
      width: 260,
      cellSx: inputCellSx,
      render: (row, index) => (
        <CountFigureWithPerson
          control={control}
          index={fieldIndex(row, index)}
          figure="wasted"
          person="witness"
          medication={row.medicationName}
          figureLabel="Wasted"
          personLabel="Witness"
          personPlaceholder="Witness"
          locked={row.lockedAt !== null || !canRecordWaste}
          disabled={!row.medicationIsActive}
          figureText={String(row.wasted)}
          personText={row.witness}
        />
      ),
    },
    {
      id: 'expectedEnd',
      label: 'Expected End',
      width: 120,
      align: 'center',
      cellSx: numericCellSx,
      // Derived as the user types, by the same helper the server uses — the
      // sheet must not have to be saved before it can be read.
      render: (row, index) => {
        const figures = figuresAt(fieldIndex(row, index));
        return figures ? expectedEnd(figures) : row.expectedEnd;
      },
    },
    {
      id: 'end',
      label: 'End Count',
      width: 130,
      cellSx: inputCellSx,
      render: (row, index) => (
        <CountFigureCell
          control={control}
          index={fieldIndex(row, index)}
          field="end"
          medication={row.medicationName}
          label="End Count"
          locked={row.lockedAt !== null}
          disabled={!row.medicationIsActive}
          text={row.endCount === null ? '—' : String(row.endCount)}
        />
      ),
    },
    {
      id: 'discrepancy',
      label: 'Discrepancy',
      width: 120,
      align: 'center',
      cellSx: numericCellSx,
      // Beside the figures rather than counted up at the top of the page: the
      // problem is on this line, and that is where it should be readable.
      render: (row, index) => {
        const figures = figuresAt(fieldIndex(row, index));
        return <DiscrepancyChip value={figures ? discrepancy(figures) : row.discrepancy} />;
      },
    },
    {
      id: 'actions',
      label: 'Actions',
      pinned: false,
      width: 130,
      render: (row) => (
        <CountRowActionCell
          medication={row.medicationName}
          locked={row.lockedAt !== null}
          disabled={!row.medicationIsActive}
          saving={savingId === row.medicationId}
          onSave={() => onSaveRow(row.medicationId)}
        />
      ),
    },
  ];

  return (
    <DataTable<CountSheetRow>
      columns={columns}
      rows={rows}
      getRowKey={(row) => row.medicationId}
      // An inactive drug's line is greyed, not gone: the sheet still lists what
      // the drawer holds, and the tooltip on the row says why it takes nothing.
      rowSx={(row) => (row.medicationIsActive ? undefined : { opacity: 0.55 })}
      loading={loading}
      tableLayout="fixed"
      minWidth={1540}
      fillHeight
      error={error}
      footer={
        <Paginator
          page={page}
          totalPages={totalPages}
          totalRecord={totalRows}
          defaultSize={rowsPerPage}
          onPageChange={onPageChange}
          onRecordsPerPageChange={onRowsPerPageChange}
        />
      }
    />
  );
}
