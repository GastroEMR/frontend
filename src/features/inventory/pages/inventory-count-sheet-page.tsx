import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Box, Skeleton, Tooltip, Typography } from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import DownloadOutlinedIcon from '@mui/icons-material/DownloadOutlined';
import PrintOutlinedIcon from '@mui/icons-material/PrintOutlined';
import { zodResolver } from '@hookform/resolvers/zod';
import dayjs from '../../../lib/dayjs';
import { useForm, useWatch } from 'react-hook-form';
import { useNavigate } from 'react-router-dom';
import {
  ConfirmationPopUp,
  CustomButton,
  DatePickerField,
  listPageSx,
  listTableRegionSx,
  listToolbarActionsSx,
  listToolbarSx,
} from '../../../components/common';
import { useSnackbar } from '../../../hooks/use-snackbar';
import { describeApiError } from '../../../lib/api-error';
import { downloadCsv, toCsv } from '../../../lib/csv';
import { palette } from '../../../theme/palette';
import CountSheetTable from '../components/count-sheet-table';
import CountVerificationBand from '../components/count-verification-band';
import {
  EMPTY_NURSE_PAIR,
  nursePairSchema,
  type NursePairValues,
} from '../components/count-verification-schema';
import { countable, discrepancy, expectedEnd, isSheetLocked } from '../components/count-arithmetic';
import {
  countSheetSchema,
  toFormRow,
  type CountRowValues,
  type CountSheetValues,
} from '../components/count-schema';
import { CSV_COLUMNS } from '../components/count-sheet-columns';
import CountSheetPrintSheet from '../components/count-sheet-print-sheet';
import MedicationDialog from '../components/medication-dialog';
import { toolbarButtonsSx } from '../constants/inventory-constants';
import { DEFAULT_ROWS_PER_PAGE, SettingsToneChip } from '../../settings';
import { DATE_FORMAT, formatDateTime } from '../../../lib/formatters';
import { useCountSheet } from '../hooks/inventory-use-count-sheet';
import { useMedications } from '../hooks/inventory-use-medications';
import type { CountSheetRow, Medication } from '../types';
import PermissionGate from '../../auth/components/permission-gate';

const ISO_DATE = 'YYYY-MM-DD';

/** A sheet row carries enough of the drug to edit it without another fetch. */
const medicationFrom = (row: CountSheetRow): Medication => ({
  id: row.medicationId,
  name: row.medicationName,
  strength: row.medicationStrength,
  unit: row.unit as Medication['unit'],
  category: row.medicationCategory,
  startCount: row.startCount ?? 0,
  createdBy: '',
  isActive: row.medicationIsActive,
});

/** Hidden from sight but not from a screen reader. */
const offScreenSx = {
  position: 'absolute' as const,
  width: 1,
  height: 1,
  overflow: 'hidden',
  clip: 'rect(0 0 0 0)',
  whiteSpace: 'nowrap' as const,
};

/**
 * Inventory: one date, one row per stocked drug.
 *
 * This is the whole section, not a tab of it — the sheet *is* the practice's
 * medication list, so a drug is added, corrected and removed from the row it
 * appears on rather than from a second screen keeping its own copy of the same
 * facts.
 *
 * The row is a form. Nothing is pre-filled from clinical records on purpose — a
 * drawer that always agrees with itself is a drawer nobody is really counting.
 * The one figure carried in is the start, from the last confirmed day.
 */
export default function InventoryCountSheetPage() {
  const [countDate, setCountDate] = useState(() => dayjs().format(ISO_DATE));
  // Keyed by date: a new date is a new document, so it gets a fresh form seeded
  // from its own sheet — nothing typed against the old day can carry over.
  return <CountSheetForDate key={countDate} countDate={countDate} onDateChange={setCountDate} />;
}

function CountSheetForDate({
  countDate,
  onDateChange,
}: {
  countDate: string;
  onDateChange: (date: string) => void;
}) {
  const { showSuccess, showError, snackbar } = useSnackbar();

  const [editing, setEditing] = useState<Medication | null>(null);
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [deleting, setDeleting] = useState<CountSheetRow | null>(null);
  const navigate = useNavigate();
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [isConfirmingSheet, setIsConfirmingSheet] = useState(false);
  const [isLockingSheet, setIsLockingSheet] = useState(false);
  const [isUnlockingSheet, setIsUnlockingSheet] = useState(false);
  const [isConfirmingUnlock, setIsConfirmingUnlock] = useState(false);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [isSavingAll, setIsSavingAll] = useState(false);
  const [isPrinting, setIsPrinting] = useState(false);
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(DEFAULT_ROWS_PER_PAGE);
  /** What the screen reader is told after each save — see the live region below. */
  const [liveMessage, setLiveMessage] = useState('');

  const {
    rows,
    verification,
    isLoading,
    isError,
    handleSave,
    handleSaveAll,
    handleConfirmSheet,
    handleVerifyStart,
    handleVerifyEnd,
    handleUnlock,
  } = useCountSheet(countDate);
  // The catalogue's writes, driven from this screen's own row controls.
  const medications = useMedications('');

  /*
   * THE FORM'S ROW ORDER IS FIXED; the table's is not.
   *
   * React-hook-form addresses a row by position (`rows.3.start`), and keeps a
   * dirty box at that path when new values arrive. The sheet, meanwhile, comes
   * back sorted by drug name — so adding a medication (from this very screen)
   * refetches a list with one more row in the middle of it, and every path
   * after the insertion point silently means a different drug. Typed figures
   * slid onto the row below, the spinner landed on the row above, and Save
   * filed one drug's count against another.
   *
   * So the form keeps its own order: a drug holds the index it was first given
   * for as long as the sheet is open, and a newly added one is appended rather
   * than inserted. A drug that leaves the sheet keeps its slot too — removing
   * it would shift everything after it, which is the bug. Nothing renders it:
   * the table draws `rows`, and finds each one's boxes by `medicationId`.
   */
  const { control, trigger, getValues, reset } = useForm<CountSheetValues>({
    resolver: zodResolver(countSheetSchema),
    defaultValues: { rows: [] },
    mode: 'onTouched',
  });

  /*
   * The order the form already holds, with new drugs appended — never the
   * sheet's own order.
   *
   * RHF addresses a row by position (`rows.3.start`) and keeps a dirty box at
   * that path when new values arrive. The sheet comes back sorted by drug
   * name, so adding a medication — from this very screen — refetches a list
   * with one more row in the MIDDLE of it, and from that moment every path
   * after the insertion point means a different drug: typed figures slid onto
   * the row below, the spinner landed on the row above, and Save filed one
   * drug's count against another.
   *
   * Keeping the order the form already has makes a position permanent. A drug
   * that has left the sheet keeps its slot too, holding whatever was typed —
   * dropping it would shift everything after it, which is the bug again.
   * Nothing renders it: the table draws `rows` and finds each one's boxes by
   * `medicationId`.
   */
  /* What the server currently says, as one string. The sheet is rebuilt on
   * every render, so this — not the array — is what "the data changed" means. */
  const sheetSignature = rows
    .map((row) => [
      row.medicationId, row.startCount, row.added, row.given, row.givenBy,
      row.wasted, row.witness, row.endCount, row.note, row.lockedAt,
      row.medicationName, row.medicationIsActive,
    ].join('\u0001'))
    .join('\u0002');

  useEffect(() => {
    const held = getValues('rows') ?? [];
    const rowById = new Map(rows.map((row) => [row.medicationId, row]));
    const seen = new Set(held.map((row) => row.medicationId));
    reset(
      {
        rows: [
          // Held first, at the index each drug already has.
          ...held.map((row) => {
            const fresh = rowById.get(row.medicationId);
            // Gone from the sheet: keep the slot and whatever is in it.
            return fresh ? toFormRow(fresh) : row;
          }),
          ...rows.filter((row) => !seen.has(row.medicationId)).map(toFormRow),
        ],
      },
      // What the user is mid-way through typing survives a background refetch
      // — and now survives it on the right drug.
      { keepDirtyValues: true, keepErrors: true },
    );
    // `rows` is rebuilt every render; the signature is what actually changed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sheetSignature]);

  /** A drug's position in the form — the only safe way to address its boxes. */
  const indexOf = (medicationId: string) =>
    (getValues('rows') ?? []).findIndex((row) => row?.medicationId === medicationId);

  const watched = useWatch({ control, name: 'rows' }) ?? [];
  const sheetLocked = isSheetLocked(rows);

  /*
   * Paged for reading only. The form still holds every row, and Save All,
   * Confirm & Lock and the CSV all work off the whole sheet — a count that
   * confirmed only the page you happened to be looking at would be worse than
   * no count. The server sends the sheet whole for the same reason.
   */
  const rowOffset = page * rowsPerPage;
  const visibleRows = rows.slice(rowOffset, rowOffset + rowsPerPage);
  const startVerified = verification.startConfirmedAt !== null;

  // The two nurses who count the drawer out. Their own form, because it is
  // answered inside the Confirm & Lock dialog rather than on the sheet.
  const endNurses = useForm<NursePairValues>({
    resolver: zodResolver(nursePairSchema),
    defaultValues: EMPTY_NURSE_PAIR,
    // Reactive, like the band's start form: a saved pair reads back into its
    // own boxes so it stays correctable until the sheet is locked.
    values: { nurse1: verification.endNurse1, nurse2: verification.endNurse2 },
    mode: 'onTouched',
  });

  /** Rows still missing an end count — what Confirm & Lock is waiting for. */
  const outstanding = rows.filter(
    (row, index) => countable(row) && (watched[index]?.end ?? '') === '',
  ).length;

  /** Says what happened to the line, including whether it balanced. */
  const announce = (values: CountRowValues) => {
    const gap = discrepancy(values);
    const balance =
      gap === null || gap === 0
        ? 'It balances.'
        : `It is ${Math.abs(gap)} ${gap < 0 ? 'short of' : 'over'} the expected ${expectedEnd(values)}.`;
    setLiveMessage(`${values.medicationName} saved. ${balance}`);
  };

  // Paths go to `trigger` as arrays on purpose: a string path makes RHF emit a
  // state signal named after it, and a box subscribed to `rows.1.start` never
  // sees a signal named `rows.1` — the error lands in form state and stays
  // invisible. An array emits an unnamed signal every box re-renders on.
  const saveRow = async (medicationId: string) => {
    const index = indexOf(medicationId);
    if (index < 0) return;
    if (!(await trigger([`rows.${index}`]))) return;
    const values = getValues(`rows.${index}`);
    setSavingId(values.medicationId);
    try {
      await handleSave(values);
      announce(values);
      showSuccess('Count saved successfully.');
    } catch (error) {
      // A 409 for a confirmed line or a locked sheet reaches the user verbatim.
      showError(describeApiError(error, `${values.medicationName} could not be saved.`));
    } finally {
      setSavingId(null);
    }
  };

  /** The lines still being counted: not confirmed, drug still active.
   *  Their FORM positions, found by drug — see `formOrder`. */
  const editableIndexes = rows.flatMap((row) =>
    countable(row) ? [indexOf(row.medicationId)] : [],
  ).filter((index) => index >= 0);

  /** Every editable row, as the boxes currently read them. */
  const unlockedRows = () => {
    const values = getValues('rows');
    return editableIndexes.map((index) => values[index]);
  };

  /** Validates the editable rows only: a disabled, inactive line is not asked for a start count. */
  const validateUnlocked = async () =>
    editableIndexes.length > 0 && trigger(editableIndexes.map((index) => `rows.${index}` as const));

  const saveAll = async () => {
    if (!(await validateUnlocked())) return;
    const unlocked = unlockedRows();
    if (unlocked.length === 0) return;
    setIsSavingAll(true);
    try {
      await handleSaveAll(unlocked);
      const short = unlocked.filter((row) => {
        const gap = discrepancy(row);
        return gap !== null && gap !== 0;
      }).length;
      const balance = short === 0 ? 'Every line balances.' : `${short} did not balance.`;
      setLiveMessage(`${unlocked.length} lines saved. ${balance}`);
      showSuccess('Counts saved successfully.');
    } catch (error) {
      showError(describeApiError(error, 'The sheet could not be saved.'));
    } finally {
      setIsSavingAll(false);
    }
  };

  // The nurse pair is checked before the popup opens (see the button), so its
  // errors show under the band's boxes instead of behind a dialog.
  const confirmSheet = async () => {
    setIsConfirmingSheet(false);
    if (!(await validateUnlocked())) return;
    const unlocked = unlockedRows();
    const nurses = endNurses.getValues();
    setIsLockingSheet(true);
    try {
      await handleConfirmSheet(unlocked, { nurse1: nurses.nurse1, nurse2: nurses.nurse2 });
      setLiveMessage(`The count sheet for ${countDate} is confirmed and locked.`);
      showSuccess('Count sheet confirmed successfully.');
      // No reset here: the form is fed by `values` from the server, which only
      // re-applies when the pair *changes*. Blanking it by hand left the boxes
      // empty after the next unlock, because the server's pair was unchanged.
    } catch (error) {
      showError(describeApiError(error, 'The count sheet could not be confirmed.'));
    } finally {
      setIsLockingSheet(false);
    }
  };

  const unlockSheet = async () => {
    setIsUnlockingSheet(true);
    try {
      // No reason prompt: reopening is a one-click correction, and the audit
      // log already records who did it and when.
      await handleUnlock('');
      setLiveMessage(`The count sheet for ${countDate} has been reopened.`);
      showSuccess('Count sheet reopened successfully.');
      setIsConfirmingUnlock(false);
    } catch (error) {
      showError(describeApiError(error, 'The count sheet could not be reopened.'));
    } finally {
      setIsUnlockingSheet(false);
    }
  };

  // The saved sheet, every row: what the paper shows, in the same columns first.
  const exportCsv = () => downloadCsv(`count-sheet-${countDate}.csv`, toCsv(rows, CSV_COLUMNS));

  return (
    // `clip`, not `hidden`: stops the page scrolling sideways without becoming a
    // scroll container itself — the table keeps its own scroll both ways.
    <Box sx={{ ...(listPageSx as object), overflowX: 'clip' }}>
      <Box sx={listToolbarSx} data-no-print>
        <Box sx={{ minWidth: 0 }}>
          <Typography
            component="h1"
            sx={{
              fontSize: { xs: 18, sm: 22 },
              fontWeight: 600,
              color: palette.text.primary,
              lineHeight: 1.2,
            }}
          >
            Inventory
          </Typography>
          <Typography
            sx={{ fontSize: { xs: 12, sm: 13 }, fontWeight: 500, color: palette.text.secondary }}
          >
            {dayjs(countDate).format(`dddd, ${DATE_FORMAT}`)}
          </Typography>
          {/* Under the date, where the eye lands first: a locked sheet should
              say so before anyone reads a figure off it. */}
          {sheetLocked ? (
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mt: 0.5 }}>
              <SettingsToneChip label="Locked" tone="positive" />
              <Typography sx={{ fontSize: 12, color: palette.text.secondary }}>
                {verification.lockedBy ? `by ${verification.lockedBy}` : ''}
                {verification.lockedAt ? ` on ${formatDateTime(verification.lockedAt)}` : ''}
              </Typography>
            </Box>
          ) : null}
        </Box>

        <Box sx={{ ...listToolbarActionsSx, ...toolbarButtonsSx }}>
          {/* Full width on a phone: the date is what the whole sheet hangs off,
              so it gets its own line rather than half of one. */}
          <Box sx={{ width: { xs: '100%', sm: 216 }, flex: { xs: '1 1 100%', sm: '0 0 auto' } }}>
            {/* A single date, not a range: a count is a document answered on its
                own day, and a sheet spanning two would report the sum of two
                reconciliations. No clear icon — clearing only snaps back to
                today, and the icon is what was eating the year. */}
            <DatePickerField
              value={dayjs(countDate)}
              onChange={(value) => onDateChange((value ?? dayjs()).format(ISO_DATE))}
              showClearIcon={false}
              fontSize="14px"
              bgWhite
            />
          </Box>

          <CustomButton
            variant="outline"
            icon={<PrintOutlinedIcon sx={{ fontSize: 16 }} />}
            loading={isPrinting}
            onClick={() => setIsPrinting(true)}
          >
            Print
          </CustomButton>

          <PermissionGate permission="inventory.export_sheet">
            <CustomButton
              variant="outline"
              icon={<DownloadOutlinedIcon sx={{ fontSize: 16 }} />}
              onClick={exportCsv}
            >
              Export CSV
            </CustomButton>
          </PermissionGate>

          {!sheetLocked ? (
            <>
              {/* The whole drawer is counted, then written down once — that is
                  the order somebody actually works in. Nothing is locked by it. */}
              <PermissionGate permission="inventory.adjust_quantity">
                <CustomButton
                  variant="outline"
                  loading={isSavingAll}
                  disabled={rows.length === 0}
                  onClick={() => void saveAll()}
                >
                  Save All
                </CustomButton>
              </PermissionGate>

              {/* Advisory, not a gate: the server refuses an unsigned start (409)
                  and names the lines with no end count (400). Blocking the click
                  only hid the reason behind a greyed-out button. */}
                <Tooltip
                  title={
                    !startVerified
                      ? 'Two nurses have to sign the start of the day first.'
                      : outstanding > 0
                        ? `${outstanding} line${outstanding === 1 ? '' : 's'} still ${outstanding === 1 ? 'has' : 'have'} no end count.`
                        : ''
                  }
                >
                  <span>
                    <PermissionGate permission="inventory.reconcile">
                      <CustomButton
                        variant="outline"
                        disabled={rows.length === 0}
                        loading={isLockingSheet}
                        onClick={async () => {
                          if (await endNurses.trigger()) setIsConfirmingSheet(true);
                        }}
                      >
                        Confirm &amp; Lock
                      </CustomButton>
                    </PermissionGate>
                  </span>
                </Tooltip>

              <PermissionGate permission="inventory.add_medication">
                <CustomButton
                  icon={<AddIcon sx={{ fontSize: 18 }} />}
                  onClick={() => setIsAddOpen(true)}
                >
                  Add Medication
                </CustomButton>
              </PermissionGate>
            </>
          ) : (
            <PermissionGate permission="inventory.reconcile">
              <CustomButton
                variant="outline"
                loading={isUnlockingSheet}
                onClick={() => setIsConfirmingUnlock(true)}
              >
                Unlock
              </CustomButton>
            </PermissionGate>
          )}
        </Box>
      </Box>


      {/*
        The running tally goes here rather than into a banner: somebody working
        down the table with a screen reader has no other way to be told the line
        they just saved is two ampoules short — a red figure in a column they
        have moved past cannot tell them.
      */}
      <Box aria-live="polite" sx={offScreenSx}>
        {liveMessage}
      </Box>

      {/* The signature band sits below, so on a phone or tablet the region keeps a floor of its own instead of being squeezed to the header. */}
      <Box sx={{ ...(listTableRegionSx as object), minHeight: { xs: 480, md: 0 } }} data-no-print>
        <CountSheetTable
          rows={visibleRows}
          sheetLocked={sheetLocked}
          rowOffset={rowOffset}
          values={watched as CountRowValues[]}
          page={page}
          totalPages={Math.ceil(rows.length / rowsPerPage)}
          totalRows={rows.length}
          rowsPerPage={rowsPerPage}
          onPageChange={(_event, next) => setPage(next)}
          onRowsPerPageChange={(next) => {
            setRowsPerPage(next);
            setPage(0);
          }}
          control={control}
          loading={isLoading}
          error={isError}
          savingId={savingId}
          onSaveRow={(medicationId) => void saveRow(medicationId)}
          onEditMedication={(row) => setEditing(medicationFrom(row))}
          onDeleteMedication={(row) => {
            setDeleteError(null);
            setDeleting(row);
          }}
          onOpenMedication={(row) =>
            navigate(`/inventory/medications/${row.medicationId}/log?date=${countDate}`)
          }
        />
      </Box>

      {/* The paper copy: title, date and every row, unclipped — built only while printing. */}
      {isPrinting &&
        createPortal(
          // Off-screen rather than hidden: `elementToPdf` measures real layout,
          // which a `display: none` element does not have.
          <Box sx={{ position: 'fixed', left: '-10000px', top: 0 }}>
            <CountSheetPrintSheet
              countDate={countDate}
              rows={rows}
              verification={verification}
              onDone={(ok) => {
                setIsPrinting(false);
                if (!ok) showError('Could not prepare the count sheet for printing.');
              }}
            />
          </Box>,
          document.body,
        )}

      {/* Under the sheet it signs, the way a signature block sits at the foot
          of a paper form. On paper the print sheet draws its own signature
          block, so the live band stays on screen. Until the sheet arrives the
          band would read as unsigned, so it is a placeholder of its shape. */}
      {isLoading ? (
        <Skeleton variant="rounded" height={66} sx={{ mt: 1.5, flexShrink: 0, borderRadius: '8px' }} data-no-print />
      ) : (
      <CountVerificationBand
        verification={verification}
        hasLines={rows.length > 0}
        sheetLocked={sheetLocked}
        endControl={endNurses.control}
        onVerifyEnd={() =>
          endNurses.handleSubmit(async (values) => {
            try {
              await handleVerifyEnd({ nurse1: values.nurse1, nurse2: values.nurse2 });
              setLiveMessage('End of day signed by two nurses.');
              showSuccess('End of day verified successfully.');
            } catch (error) {
              showError(describeApiError(error, 'The end of day could not be verified.'));
              throw error;
            }
          })()
        }
        onVerifyStart={async (nurses) => {
          try {
            await handleVerifyStart(nurses);
            setLiveMessage('Start of day signed by two nurses.');
            showSuccess('Start of day verified successfully.');
          } catch (error) {
            showError(describeApiError(error, 'The start of day could not be verified.'));
            throw error;
          }
        }}
      />
      )}

      <MedicationDialog
        open={isAddOpen || editing !== null}
        onClose={() => {
          setIsAddOpen(false);
          setEditing(null);
        }}
        editing={editing}
        onSubmit={async (values) => {
          try {
            await medications.handleSubmit(values, editing?.id ?? null);
            showSuccess(editing ? 'Medication updated successfully.' : 'Medication added successfully.');
          } catch (error) {
            // Rethrown so the dialog stays open with the user's values intact.
            showError(describeApiError(error, 'The medication could not be saved.'));
            throw error;
          }
        }}
      />

      <ConfirmationPopUp
        open={deleting !== null}
        onClose={() => setDeleting(null)}
        loading={medications.isDeleting}
        onConfirm={async () => {
          const row = deleting;
          if (!row) return;
          try {
            await medications.handleDelete(row.medicationId);
            setDeleting(null);
            showSuccess('Medication deleted successfully.');
          } catch (error) {
            // A drug that has been counted cannot be removed. That is the
            // server's sentence and it belongs in the dialog, not a toast that
            // disappears while the user is still looking at the question.
            setDeleteError(
              describeApiError(error, `${row.medicationName} could not be deleted.`),
            );
          }
        }}
        destructive
        title="Delete Medication?"
        confirmLabel="Delete"
        errorMessage={deleteError}
        message="Are you sure you want to delete this medication? Counts already filed against it are not affected."
      />

      <ConfirmationPopUp
        open={isConfirmingSheet}
        onClose={() => setIsConfirmingSheet(false)}
        loading={isLockingSheet}
        onConfirm={() => void confirmSheet()}
        title="Confirm Count Sheet?"
        confirmLabel="Confirm & Lock"
        message="Are you sure you want to confirm this count sheet? Each medication's shelf quantity is set to its end count, and the two end-of-day nurses are stamped against every line. The sheet can be reopened afterwards."
      />

      <ConfirmationPopUp
        open={isConfirmingUnlock}
        onClose={() => setIsConfirmingUnlock(false)}
        loading={isUnlockingSheet}
        onConfirm={() => void unlockSheet()}
        title="Unlock Count Sheet?"
        confirmLabel="Unlock"
        message="Are you sure you want to unlock this count sheet? Every line becomes editable again and will need to be confirmed and locked once more."
      />

      {snackbar}
    </Box>
  );
}
