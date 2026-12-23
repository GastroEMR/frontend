import { z } from 'zod';
import { msg, optionalEmail } from '../field-schemas';
import { INTERVIEW_OPTIONS } from './options';

/**
 * The Patient Interview Form's answers, as the form holds them.
 *
 * Mirrors `patients/chart/interview_schema.py` — same keys, same option codes
 * (from the synced `options.ts`), same shapes — so what the form saves is
 * what the API accepts without a translation layer. The API re-checks all of
 * it; this copy is what puts a message beside the right box.
 *
 * Nothing but the two consents and "reviewed with" is required to SUBMIT:
 * the paper form lets most of it stay blank, and a questionnaire that refuses
 * to be finished gets finished on paper instead. Autosave never validates.
 */

type Section = Exclude<keyof typeof INTERVIEW_OPTIONS, '_comment'>;

const codeOf = <S extends Section>(section: S) =>
  z.enum(
    INTERVIEW_OPTIONS[section].map((option) => option.code) as [string, ...string[]],
  );

/** A single choice that may still be unanswered. */
const optionalChoice = (section: Section) => z.union([codeOf(section), z.literal('')]);

const text = (max = 200) => z.string().max(max, msg.maxLength('This', max)).default('');

/** "Other" lines a section takes — mirrors `OTHER_MAX` in `interview_schema.py`. */
export const OTHER_MAX = 20;

/**
 * The "Other: ____" lines: as many as the patient added (up to `OTHER_MAX`),
 * and never fewer than the `paper` count, so every line on the printed sheet
 * has a value and an untouched one saves as `''` rather than as a hole the
 * API refuses.
 */
const otherLines = (paper: number) =>
  z
    .array(text())
    // A section with no Other line on paper (immunizations) takes none.
    .max(paper ? OTHER_MAX : 0)
    .default([])
    .transform((lines) =>
      Array.from({ length: Math.max(paper, lines.length) }, (_, index) => lines[index] ?? ''),
    );

/**
 * "When:" is a date the picker chose (`YYYY-MM-DD`) or blank. The picker
 * keeps it between the patient's birth and today; the API checks the same.
 */
const datedItem = (section: Section) =>
  z.object({
    code: codeOf(section),
    when: z.string().regex(/^(\d{4}-\d{2}-\d{2})?$/, 'Pick a date.').default(''),
  });

/** None / ☐ + When rows / Other lines. */
const checklist = (section: Section, otherCount: number) =>
  z.object({
    none: z.boolean().default(false),
    items: z.array(datedItem(section)).default([]),
    other: otherLines(otherCount),
  });

/**
 * Alcohol and drugs fill quantity, exercise length; `type_other` says what an
 * alcohol "Other" is; `number` is only on rows saved before it was dropped.
 */
export const habitRowSchema = z.object({
  type: text(60),
  type_other: text(60),
  quantity: text(60),
  number: text(60),
  length: text(60),
  frequency: text(60),
});
export type HabitRow = z.infer<typeof habitRowSchema>;

const habit = z.object({
  none: z.boolean().default(false),
  rows: z.array(habitRowSchema).max(5).default([]),
});

export const interviewAnswersSchema = z.object({
  notes: text(500),
  // Both addresses, and which of them to write to — either, or both.
  preferred_email: z
    .object({
      kinds: z.array(codeOf('email_kind')).default([]),
      personal: optionalEmail('Personal email').default(''),
      work: optionalEmail('Work email').default(''),
    })
    .prefault({}),
  demographics: z
    .object({
      race: optionalChoice('race').default(''),
      race_other: text(100),
      ethnicity: optionalChoice('ethnicity').default(''),
      birth_sex: optionalChoice('birth_sex').default(''),
      birth_sex_other: text(100),
      gender_identity: optionalChoice('gender_identity').default(''),
      gender_identity_other: text(100),
      preferred_language: optionalChoice('preferred_language').default(''),
      marital_status: optionalChoice('marital_status').default(''),
      marital_status_other: text(100),
    })
    .prefault({}),
  allergies: z
    .object({
      codes: z.array(codeOf('allergies')).default([]),
      other: otherLines(3),
    })
    .prefault({}),
  immunizations: checklist('immunizations', 0).prefault({}),
  studies: checklist('studies', 1).prefault({}),
  conditions: checklist('conditions', 2).prefault({}),
  procedures: checklist('procedures', 2).prefault({}),
  social: z
    .object({
      occupation: text(100),
      children: text(20),
      alcohol: habit.prefault({}),
      caffeine: z
        .object({ none: z.boolean().default(false), intake: text() })
        .prefault({}),
      smoking: optionalChoice('smoking').default(''),
      smoking_other: text(100),
      // Ticked beside None; None clears them, and either clears None.
      drugs: habit
        .extend({ marijuana: z.boolean().default(false), other: z.boolean().default(false) })
        .prefault({}),
      exercise: habit.prefault({}),
    })
    .prefault({}),
  consents: z
    .object({
      medication_history: optionalChoice('consent').default(''),
      share_data: optionalChoice('consent').default(''),
    })
    .prefault({}),
  reviewed_with: optionalChoice('reviewed_with').default(''),
});

export type InterviewAnswers = z.infer<typeof interviewAnswersSchema>;

/**
 * What a saved form (possibly partial, possibly `{}`) becomes on screen — and
 * what the screen's values become on the wire. Both directions go through the
 * schema, so an input the user never touched (`undefined` in RHF) is `''` in
 * the payload and the API's "must be text" never fires.
 */
export const parseAnswers = (raw: unknown): InterviewAnswers =>
  interviewAnswersSchema.parse(raw && typeof raw === 'object' ? raw : {});

export const emptyAnswers = (): InterviewAnswers => parseAnswers({});

/** Submit adds the three things the practice will not accept unsigned. */
export const interviewSubmitSchema = interviewAnswersSchema.superRefine((values, ctx) => {
  if (values.consents.medication_history === '') {
    ctx.addIssue({ code: 'custom', path: ['consents', 'medication_history'], message: msg.yesNo });
  }
  if (values.consents.share_data === '') {
    ctx.addIssue({ code: 'custom', path: ['consents', 'share_data'], message: msg.yesNo });
  }
  if (values.reviewed_with === '') {
    ctx.addIssue({ code: 'custom', path: ['reviewed_with'], message: msg.select('Reviewed With') });
  }
});
