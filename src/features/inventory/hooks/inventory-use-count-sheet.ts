import { useQueryClient } from '@tanstack/react-query';
import {
  getInventoryCountSheetListQueryKey,
  getInventoryMedicationsListQueryKey,
  useInventoryCountSheetConfirmCreate,
  useInventoryCountSheetLinesUpdate,
  useInventoryCountSheetList,
  useInventoryCountSheetUnlockCreate,
  useInventoryCountSheetVerifyEndCreate,
  useInventoryCountSheetVerifyStartCreate,
} from '../../../sdk/inventory';
import { CodeStatusEnum, type CountLine } from '../../../sdk/schemas';
import type { CountRowValues } from '../components/count-schema';
import type { CountSheetRow, CountVerification } from '../types';

/** API line -> the feature's own row. `id` is null until the line is really filed. */
export const fromApiCountLine = (row: CountLine): CountSheetRow => ({
  id: row.uuid,
  filed: row.filed,
  medicationId: row.medication,
  medicationName: row.medication_name,
  medicationStrength: row.medication_strength,
  unit: row.unit,
  medicationCategory: row.medication_category,
  medicationIsActive: row.medication_status !== CodeStatusEnum.NUMBER_0,
  countDate: row.count_date,
  startCount: row.start_count ?? null,
  added: row.added ?? 0,
  given: row.given ?? 0,
  givenBy: row.given_by ?? '',
  wasted: row.wasted ?? 0,
  witness: row.witness ?? '',
  endCount: row.end_count ?? null,
  expectedEnd: row.expected_end,
  discrepancy: row.discrepancy,
  startNurse1: row.start_nurse1_initials ?? '',
  startNurse2: row.start_nurse2_initials ?? '',
  startConfirmedAt: row.start_confirmed_at ?? null,
  endNurse1: row.end_nurse1_initials ?? '',
  endNurse2: row.end_nurse2_initials ?? '',
  endConfirmedAt: row.end_confirmed_at ?? null,
  lockedAt: row.locked_at ?? null,
  lockedBy: row.locked_by ?? '',
  note: row.note ?? '',
});

/**
 * The day's signatures. Every line carries the same ones, so the first answers.
 * The lock is read off a locked line: an inactive drug's line stays open on a
 * confirmed sheet, and it may be the first row.
 */
export const verificationFrom = (rows: CountSheetRow[]): CountVerification => {
  const first = rows[0];
  const locked = rows.find((row) => row.lockedAt !== null);
  return {
    startNurse1: first?.startNurse1 ?? '',
    startNurse2: first?.startNurse2 ?? '',
    startConfirmedAt: first?.startConfirmedAt ?? null,
    endNurse1: first?.endNurse1 ?? '',
    endNurse2: first?.endNurse2 ?? '',
    endConfirmedAt: first?.endConfirmedAt ?? null,
    lockedBy: locked?.lockedBy ?? '',
    lockedAt: locked?.lockedAt ?? null,
  };
};

/** The two nurses signing one end of the day. */
export interface NursePair {
  nurse1: string;
  nurse2: string;
}

/** A blank box is "not counted", which is null — not zero. */
const optional = (value: string) => (value.trim() === '' ? null : Number(value));

/** Row values -> the upsert body. */
export const toApiCountLine = (values: CountRowValues, countDate: string) => ({
  medication: values.medicationId,
  count_date: countDate,
  start_count: optional(values.start),
  added: Number(values.added || 0),
  given: Number(values.given || 0),
  given_by: values.givenBy.trim(),
  wasted: Number(values.wasted || 0),
  witness: values.witness.trim(),
  end_count: optional(values.end),
  note: values.note,
});

/**
 * The count sheet for one date, and the three writes the page makes against it.
 *
 * Every write invalidates the medication list as well as the sheet: confirming
 * a line moves the drug's `start_count`, which is the number the other screen
 * is showing.
 */
export function useCountSheet(countDate: string) {
  const queryClient = useQueryClient();

  const query = useInventoryCountSheetList({ date: countDate });
  const upsert = useInventoryCountSheetLinesUpdate();
  const confirmSheet = useInventoryCountSheetConfirmCreate();
  const verifyStart = useInventoryCountSheetVerifyStartCreate();
  const verifyEnd = useInventoryCountSheetVerifyEndCreate();
  const unlockSheet = useInventoryCountSheetUnlockCreate();

  const refresh = async () => {
    await queryClient.invalidateQueries({ queryKey: getInventoryCountSheetListQueryKey() });
    await queryClient.invalidateQueries({ queryKey: getInventoryMedicationsListQueryKey() });
  };

  const rows: CountSheetRow[] = (query.data?.data ?? []).map(fromApiCountLine);

  /** Files or corrects one draft line. Resolves with the saved line. */
  const handleSave = async (values: CountRowValues) => {
    const saved = await upsert.mutateAsync({ data: toApiCountLine(values, countDate) });
    await refresh();
    return fromApiCountLine(saved.data);
  };

  /**
   * Files every row on the sheet in one go — the whole drawer counted, then
   * written down once, which is the order somebody actually works in.
   *
   * Nothing is locked: this is still a draft, and the figures stay editable.
   *
   * ponytail: one PUT per row — a practice's drug list is a few dozen rows.
   * Add a bulk upsert endpoint if that stops being true.
   */
  const handleSaveAll = async (values: CountRowValues[]) => {
    for (const row of values) {
      await upsert.mutateAsync({ data: toApiCountLine(row, countDate) });
    }
    await refresh();
  };

  /**
   * Confirm & Lock. Every unlocked row is saved first, because a medication
   * nobody filed has no line for the server to confirm.
   */
  const handleConfirmSheet = async (values: CountRowValues[], nurses: NursePair) => {
    for (const row of values) {
      await upsert.mutateAsync({ data: toApiCountLine(row, countDate) });
    }
    await confirmSheet.mutateAsync({
      data: {
        date: countDate,
        nurse1_initials: nurses.nurse1,
        nurse2_initials: nurses.nurse2,
      },
    });
    await refresh();
  };

  /** Two nurses sign the opening count, across every drug on the sheet. */
  const handleVerifyStart = async (nurses: NursePair) => {
    await verifyStart.mutateAsync({
      data: {
        date: countDate,
        nurse1_initials: nurses.nurse1,
        nurse2_initials: nurses.nurse2,
      },
    });
    await refresh();
  };

  /** The closing pair, recorded the same way. Signing is not locking. */
  const handleVerifyEnd = async (nurses: NursePair) => {
    await verifyEnd.mutateAsync({
      data: {
        date: countDate,
        nurse1_initials: nurses.nurse1,
        nurse2_initials: nurses.nurse2,
      },
    });
    await refresh();
  };

  /** Reopen a locked sheet. The reason is required and lands in the audit log. */
  const handleUnlock = async (reason: string) => {
    await unlockSheet.mutateAsync({ data: { date: countDate, reason } });
    await refresh();
  };

  return {
    rows,
    isLoading: query.isLoading,
    isError: query.isError,
    verification: verificationFrom(rows),
    handleSave,
    handleSaveAll,
    handleConfirmSheet,
    handleVerifyStart,
    handleVerifyEnd,
    handleUnlock,
  };
}
