import { msg } from '../../../lib/field-schemas';
import { CHECKIN_SECTIONS, DRIVER_REQUIRED, type CheckInSectionId } from '../constants/check-in';
import type { CheckInValues } from '../validation/check-in-schema';

/** Has → On file (yes) or Offered (no) → Outcome (offered yes): the chain is complete. */
export function directivesAnswered(v: CheckInValues): boolean {
  if (v.has_directives === 'yes') return Boolean(v.directives_on_file);
  if (v.has_directives === 'no') {
    if (v.directives_offered === 'yes') return Boolean(v.directives_outcome);
    return v.directives_offered === 'no';
  }
  return false;
}

export const needsDriver = (discharge: string) => DRIVER_REQUIRED.includes(discharge);

export function arrivalAnswered(v: CheckInValues): boolean {
  if (!v.arrival_mode || !v.discharge_arrangement) return false;
  return !needsDriver(v.discharge_arrangement) || Boolean(v.driver_name.trim() && v.driver_phone.trim());
}

export type MissingAnswers = Partial<Record<keyof CheckInValues, string>>;

/** Field → message for every answer the directives and arrival steps still lack — what a refused Next / Complete Check-In shows. */
export function missingAnswers(v: CheckInValues): MissingAnswers {
  const m: MissingAnswers = {};
  if (!v.has_directives) m.has_directives = msg.yesNo;
  else if (v.has_directives === 'yes' && !v.directives_on_file) m.directives_on_file = msg.yesNo;
  else if (v.has_directives === 'no' && !v.directives_offered) m.directives_offered = msg.yesNo;
  else if (v.has_directives === 'no' && v.directives_offered === 'yes' && !v.directives_outcome) m.directives_outcome = msg.select('Patient Response');
  if (!v.arrival_mode) m.arrival_mode = msg.select('Arrival Mode');
  if (!v.discharge_arrangement) m.discharge_arrangement = msg.select('Discharge Arrangement');
  else if (needsDriver(v.discharge_arrangement)) {
    if (!v.driver_name.trim()) m.driver_name = msg.required('Driver Name');
    if (!v.driver_phone.trim()) m.driver_phone = msg.required('Driver Phone');
  }
  return m;
}

/** A step's done mark (design `sectionDone`). */
export function sectionDone(id: CheckInSectionId, v: CheckInValues, signed: ReadonlySet<string>): boolean {
  switch (id) {
    case 'procedure':
    case 'insurance':
    case 'privacy':
      return signed.has(id);
    case 'directives':
      return directivesAnswered(v);
    case 'arrival':
      return arrivalAnswered(v);
    case 'notes':
      return Boolean(v.notes.trim());
  }
}

/** The steps Complete Check-In still waits for: every one but the optional notes (the API refuses the same). */
export const outstandingSections = (v: CheckInValues, signed: ReadonlySet<string>) =>
  CHECKIN_SECTIONS.filter((s) => !s.optional && !sectionDone(s.id, v, signed));

/**
 * The answers a parent change leaves behind, cleared: switching Has from Yes to
 * No drops On file; Offered No drops Outcome. Returns only the fields to reset.
 */
export function withdrawnDirectives(v: CheckInValues): Partial<CheckInValues> {
  const cleared: Partial<CheckInValues> = {};
  if (v.has_directives !== 'yes' && v.directives_on_file) cleared.directives_on_file = '';
  if (v.has_directives !== 'no' && v.directives_offered) cleared.directives_offered = '';
  if ((v.has_directives !== 'no' || v.directives_offered !== 'yes') && v.directives_outcome) cleared.directives_outcome = '';
  return cleared;
}
