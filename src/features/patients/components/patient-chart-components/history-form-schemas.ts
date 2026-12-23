import dayjs from '../../../../lib/dayjs';
import { z } from 'zod';
import { SOCIAL_QUESTIONS, asksSmoking } from '../../constants/patient-chart-constants';
import { isNotFuture, msg, optionalDate, optionalName, requiredDate, requiredSelect, required, text } from '../../../../lib/field-schemas';

/** Optional date, not in the future. */
export const pastDate = (label: string) => optionalDate(label).refine((value) => !value || isNotFuture(value), msg.notFuture(label));

/** ISO dates compare as strings; an unknown birth date (`''`) allows any date. */
const notBeforeBirth = (born: string) => (value: string) => !value || !born || value >= born;

/** `born` is the patient's ISO date of birth, `''` when unknown. */
export const buildMedicalHistorySchema = (born: string) => z.object({
  condition: required('Condition').max(200, msg.maxLength('Condition', 200)).refine((value) => /\p{L}/u.test(value), msg.invalid('Condition')),
  status: requiredSelect('Status'),
  onsetDate: pastDate('Onset Date').refine(notBeforeBirth(born), msg.notBeforeBirth('Onset Date')),
  /** Shown, saved and so checked (and required) only when the status is Resolved: a hidden value must not block the save. */
  resolvedDate: z.string(),
  note: text('Note', 500),
})
  .superRefine((v, ctx) => {
    if (v.status !== 'Resolved') return;
    const fail = (message: string) => ctx.addIssue({ code: 'custom', path: ['resolvedDate'], message });
    if (!v.resolvedDate) return fail(msg.required('Resolved Date'));
    const date = pastDate('Resolved Date').safeParse(v.resolvedDate);
    if (!date.success) fail(date.error.issues[0].message);
    else if (!notBeforeBirth(born)(v.resolvedDate)) fail(msg.notBeforeBirth('Resolved Date'));
    else if (v.onsetDate && v.resolvedDate < v.onsetDate) fail(msg.after('Resolved Date', 'Onset Date'));
  });
export type MedicalHistoryValues = z.infer<ReturnType<typeof buildMedicalHistorySchema>>;

export const buildSurgicalHistorySchema = (born: string) => z.object({
  procedure: requiredSelect('Procedure'),
  /** The procedure's name when `procedure` is "Other"; saved as the procedure itself. */
  otherProcedure: text('Specify Procedure', 200).optional(),
  date: requiredDate('Date').refine(isNotFuture, msg.notFuture('Date')).refine(notBeforeBirth(born), msg.notBeforeBirth('Date')),
  surgeon: optionalName('Surgeon', 100),
  facility: z.string(),
  note: text('Note', 500),
})
  .refine((v) => v.procedure !== 'Other' || !!v.otherProcedure?.trim(), { path: ['otherProcedure'], message: msg.required('Specify Procedure') });
export type SurgicalHistoryValues = z.infer<ReturnType<typeof buildSurgicalHistorySchema>>;

/** Blank, or a number in [min, max] (`integer` refuses a fraction). */
const quantity = (label: string, min: number, max: number, integer = false) =>
  z.string().trim().refine(
    (v) => v === '' || (Number.isFinite(Number(v)) && Number(v) >= min && Number(v) <= max && (!integer || Number.isInteger(Number(v)))),
    msg.between(label, min, max),
  );

/** `born` is the patient's ISO date of birth, `''` when unknown (then years smoked is not checked against age). */
export const buildSocialHistorySchema = (born: string) => z.object({
  problemType: requiredSelect('Problem Type'),
  response: requiredSelect('Response'),
  detail: text('Detail', 500),
  packsPerDay: quantity('Packs per Day', 0.1, 10),
  yearsSmoked: quantity('Years Smoked', 0, 100, true),
  drinksPerWeek: quantity('Drinks per Week', 0, 200, true),
})
  // A response left over from another question is not an answer to this one.
  .refine((v) => (SOCIAL_QUESTIONS[v.problemType] ?? []).includes(v.response), { path: ['response'], message: msg.select('Response') })
  // A smoker's packs and years are required; hidden otherwise, so not checked.
  .refine((v) => !asksSmoking(v.problemType, v.response) || v.packsPerDay !== '', { path: ['packsPerDay'], message: msg.required('Packs per Day') })
  .refine((v) => !asksSmoking(v.problemType, v.response) || v.yearsSmoked !== '', { path: ['yearsSmoked'], message: msg.required('Years Smoked') })
  // Nobody smokes longer than they have been alive.
  .refine((v) => !asksSmoking(v.problemType, v.response) || !born || v.yearsSmoked === '' || Number(v.yearsSmoked) <= dayjs().diff(born, 'year'), {
    path: ['yearsSmoked'], message: "Years Smoked cannot be more than the patient's age.",
  })
  // "Other" says nothing on its own: the detail is the answer.
  .refine((v) => v.response !== 'Other' || !!v.detail.trim(), { path: ['detail'], message: msg.required('Detail') });
export type SocialHistoryValues = z.infer<ReturnType<typeof buildSocialHistorySchema>>;
