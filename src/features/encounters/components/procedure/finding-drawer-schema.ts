import { z } from 'zod';
import { msg, requiredSelect } from '../../../../lib/field-schemas';
import { findingFieldShown, findingFieldsOf, type FindingField, type FindingValues, type ReportOptions } from '../../constants/report';

/** The complication whose text box must be filled (the server's `findings.OTHER_COMPLICATION`). */
const OTHER_COMPLICATION = 'Other complication';

/**
 * The answers a finding type cannot be filed without (the server's `validate_values`): an "Other" finding says what was
 * found only in its description; a polyp's size sets its surveillance interval.
 */
export const isRequiredFindingField = (findingType: string, f: FindingField) =>
  (findingType === 'other' && f.id === 'notes') || (findingType === 'polyp' && f.id === 'size');

const blank = (v: unknown) => v === undefined || v === null || v === '';

/** A required answer left blank. A size range counts as given once its "from" is (a single size is `from` alone). */
function missingRequired(findingType: string, f: FindingField, values: FindingValues): boolean {
  const v = values[f.id];
  if (f.id === 'otherComplication') return values.complication === OTHER_COMPLICATION && !String(v ?? '').trim();
  if (!isRequiredFindingField(findingType, f)) return false;
  return f.kind === 'range' ? blank((v as { from?: string } | undefined)?.from) : !String(v ?? '').trim();
}

/** Why a number the field takes is not one — the server's `findings._check_number` (whole numbers unless `integer: false`). */
export function numberError(label: string, value: unknown, min = 0, integer = true): string | null {
  if (blank(value)) return null;
  const n = Number(value);
  if (Number.isNaN(n) || (integer && !Number.isInteger(n))) return msg.invalid(label);
  return n < min ? msg.min(label, min) : null;
}

/** What is wrong with one visible answer, or null — mirrors `findings._check` for what a person can type. */
function answerError(f: FindingField, value: unknown): string | null {
  if (f.kind === 'number') return numberError(f.label, value, f.min ?? 0, f.integer ?? true);
  if (f.kind === 'range') {
    const r = (value ?? {}) as { from?: string; to?: string };
    const bad = numberError(f.label, r.from, 0.1, false) ?? numberError(f.label, r.to, 0.1, false);
    if (bad) return bad;
    if (!blank(r.from) && !blank(r.to) && Number(r.to) < Number(r.from)) return msg.min(`${f.label} "to"`, 'its "from"');
    return null;
  }
  if (f.kind === 'dose') {
    const d = (value ?? {}) as { count?: string; volume?: string };
    return numberError('No. of injections', d.count, 1) ?? numberError('Volume per injection', d.volume, 0.1, false);
  }
  return null;
}

/**
 * A finding: where and what (required), plus that type's own answers checked against the served field list — a
 * number that is not one or below its minimum, a size range the wrong way round, "Other complication" with no text,
 * a required answer left blank.
 * Hidden answers are not checked (they are dropped on save).
 */
export function buildFindingSchema(options: Pick<ReportOptions, 'finding_fields'>) {
  return z.object({
    segment: requiredSelect('Segment'),
    finding_type: requiredSelect('Finding Type'),
    values: z.record(z.string(), z.unknown()),
  }).superRefine((data, ctx) => {
    const values = data.values as FindingValues;
    for (const f of findingFieldsOf(options, data.finding_type)) {
      if (!findingFieldShown(f, values)) continue;
      const error = missingRequired(data.finding_type, f, values)
        ? msg.required(f.label)
        : answerError(f, values[f.id]);
      if (error) ctx.addIssue({ code: 'custom', path: ['values', f.id], message: error });
    }
  });
}

export type FindingFormValues = z.infer<ReturnType<typeof buildFindingSchema>>;
