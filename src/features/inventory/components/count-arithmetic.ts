/**
 * The count sheet's arithmetic, in one place.
 *
 * The server computes the same two figures. They live here as pure functions so
 * the row can re-derive them as the user types without waiting for a save —
 * and so the sheet and the API cannot drift into two answers to the question
 * the sheet exists to ask.
 */

/** A figure as typed: an empty box is nothing counted, which is zero here. */
export const num = (value: string | number | null | undefined): number =>
  Number.isFinite(Number(value)) ? Number(value) : 0;

/** Two decimals, with float noise gone: 10.5 - 8.56 is 1.94, not 1.9400000000000004. */
const round2 = (value: number): number => Math.round(value * 100) / 100;

export interface CountFigures {
  start: string | number | null;
  added: string | number | null;
  given: string | number | null;
  wasted: string | number | null;
}

/** What should be in the drawer if every figure above it is right. */
export const expectedEnd = ({ start, added, given, wasted }: CountFigures): number =>
  round2(num(start) + num(added) - num(given) - num(wasted));

/**
 * Counted minus expected — signed, so short and over read differently.
 *
 * Null while nobody has counted: a blank end box is an unanswered question, not
 * a drawer that balances.
 */
export const discrepancy = (row: CountFigures & { end: string | number | null }): number | null =>
  row.end === '' || row.end === null || row.end === undefined
    ? null
    : round2(num(row.end) - expectedEnd(row));

interface SheetLine {
  lockedAt: string | null;
  medicationIsActive: boolean;
}

/**
 * A line somebody is still expected to count: not confirmed, and for a drug
 * that is still stocked. An inactive drug stays on the sheet to be read but
 * is asked for nothing — the server skips it the same way.
 */
export const countable = (row: SheetLine): boolean =>
  row.lockedAt === null && row.medicationIsActive;

/**
 * A sheet is locked once every active line on it is confirmed.
 *
 * An empty sheet is not locked — there is nothing to have confirmed — and one
 * confirmed line among drafts does not close the page.
 */
export const isSheetLocked = (rows: SheetLine[]): boolean => {
  const active = rows.filter((row) => row.medicationIsActive);
  return active.length > 0 && active.every((row) => row.lockedAt !== null);
};
