import dayjs from '../../../lib/dayjs';
import { z } from 'zod';
import { isNotFuture, msg, required, requiredDate, requiredSelect, text } from '../../../lib/field-schemas';
import { toIsoDate } from '../../../lib/formatters';

export const OTHER_TYPE = 'other';
const OTHER_LABEL = 'Other Complication Type';
/** Shared with the picker, which refuses a typed earlier day before the schema sees it (KAN-1959). */
export const BEFORE_ENCOUNTER_MESSAGE = 'Date of Occurrence cannot be before the encounter date.';
/** The types an encounter's complications log takes — it has no sedation or cardiopulmonary entry. */
export const ENCOUNTER_TYPES = ['bleeding', 'perforation', 'infection', 'hospital_admission', 'mortality', OTHER_TYPE];

/**
 * The design's fields. Procedure is free text, or the picked encounter's
 * procedure — with an encounter the row is recorded in that encounter's log.
 */
export const complicationFormSchema = z.object({
  encounter: z.string(),
  procedure: required('Procedure').max(120, msg.maxLength('Procedure', 120)),
  complicationType: requiredSelect('Complication Type'),
  /* Only asked for under "Other", so it is optional here and required by the
     refinement below — a flat `required` would block every other type. */
  otherType: text(OTHER_LABEL, 120),
  severity: z.string(),
  // Required, unlike the design: an undated row cannot be placed in a date filter.
  occurredOn: requiredDate('Date of Occurrence').refine(isNotFuture, msg.notFuture('Date of Occurrence')),
  notes: text('Notes', 2000),
  /** The day of the encounter the row belongs to (picked, or the edited row's); blank for a typed row. Not sent. */
  encounterDate: z.string(),
}).superRefine((values, ctx) => {
  // Tied to an encounter: only the types its log takes, and nothing before the case (KAN-1959).
  if (values.encounterDate && values.complicationType && !ENCOUNTER_TYPES.includes(values.complicationType)) {
    ctx.addIssue({ code: 'custom', path: ['complicationType'], message: msg.select('Complication Type') });
  }
  if (values.encounterDate && values.occurredOn && values.occurredOn < values.encounterDate) {
    ctx.addIssue({ code: 'custom', path: ['occurredOn'], message: BEFORE_ENCOUNTER_MESSAGE });
  }
  if (values.complicationType === OTHER_TYPE && !values.otherType.trim()) {
    ctx.addIssue({ code: 'custom', path: ['otherType'], message: msg.required(OTHER_LABEL) });
  }
});

export type ComplicationFormValues = z.infer<typeof complicationFormSchema>;

/** A function, so "today" is the day the drawer opens, not the day the bundle loaded. */
export const emptyComplicationForm = (): ComplicationFormValues => ({
  encounter: '',
  procedure: '',
  complicationType: '',
  otherType: '',
  severity: '',
  occurredOn: toIsoDate(dayjs()),
  notes: '',
  encounterDate: '',
});
