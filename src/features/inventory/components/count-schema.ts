import { z } from 'zod';
import { msg } from '../../../lib/field-schemas';
import type { CountSheetRow } from '../types';

const FIGURE = /^\d+(\.\d+)?$/;

/** Letters in any script plus the punctuation names and initials use: "A. O'Brien-Lee". */
const PERSON = /^[\p{L}\s.'-]+$/u;

/** Who gave a dose or witnessed a waste: blank (the row rule below asks for it), or a name. */
const person = (label: string) =>
  z
    .string()
    .trim()
    .max(120, msg.maxLength(label, 120))
    .refine((value) => value === '' || PERSON.test(value), msg.invalid('name'));

/** One count box: blank, or a non-negative number. Half a vial is a real answer. */
const figure = (label: string) =>
  z
    .string()
    .trim()
    .refine((value) => value === '' || FIGURE.test(value), msg.invalid(label));

/** The one box that must be filled: a sheet with no opening figure counts nothing. */
const requiredFigure = (label: string) =>
  z
    .string()
    .trim()
    .min(1, { message: msg.required(label), abort: true })
    .refine((value) => FIGURE.test(value), msg.invalid(label));

/**
 * One row of the count sheet.
 *
 * The row is a form, not a record: these are the boxes somebody fills in while
 * standing at the drawer. Whether the line is already confirmed, or the sheet
 * already locked, is the server's call — it answers 409 and that sentence
 * reaches the user verbatim.
 */
export const countRowSchema = z
  .object({
    medicationId: z.string(),
    medicationName: z.string(),
    start: requiredFigure('Start Count'),
    added: figure('Added'),
    given: figure('Given'),
    givenBy: person('Given By'),
    wasted: figure('Wasted'),
    witness: person('Witness'),
    end: figure('End Count'),
    note: z.string(),
  })
  .superRefine((values, ctx) => {
    // Somebody's name against every dose that left the drawer — the same rule
    // the table enforces, so the user sees it before the request goes.
    if (values.given !== '' && Number(values.given) > 0 && values.givenBy.trim() === '') {
      ctx.addIssue({ code: 'custom', path: ['givenBy'], message: msg.required('Given By') });
    }
    if (values.wasted !== '' && Number(values.wasted) > 0 && values.witness.trim() === '') {
      ctx.addIssue({ code: 'custom', path: ['witness'], message: msg.required('Witness') });
    }
  });

export const countSheetSchema = z.object({ rows: z.array(countRowSchema) });

export type CountRowValues = z.infer<typeof countRowSchema>;
export type CountSheetValues = z.infer<typeof countSheetSchema>;

/** Server row -> the boxes. A null figure is an empty box, never a zero. */
export const toFormRow = (row: CountSheetRow): CountRowValues => ({
  medicationId: row.medicationId,
  medicationName: row.medicationName,
  start: row.startCount === null ? '' : String(row.startCount),
  added: String(row.added),
  given: String(row.given),
  givenBy: row.givenBy,
  wasted: String(row.wasted),
  witness: row.witness,
  end: row.endCount === null ? '' : String(row.endCount),
  note: row.note,
});
