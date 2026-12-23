import { z } from 'zod';
import { msg } from '../../../../lib/field-schemas';
import {
  APPOINTMENT_TITLE_MAX_LENGTH,
  MAX_DURATION_MINUTES,
  MIN_DURATION_MINUTES,
} from '../../constants/appointment-constants/appointment-constants';

/** The backend's `AppointmentType.instructions` max_length. */
export const INSTRUCTIONS_MAX_LENGTH = 2000;

export { APPOINTMENT_TITLE_MAX_LENGTH, MAX_DURATION_MINUTES, MIN_DURATION_MINUTES };

/**
 * Editor values.
 *
 * Durations are strings because the fields are text inputs; the page parses them
 * back to numbers on save. Keeping them as strings in the form means a
 * half-typed "4" is a valid intermediate state rather than a number the schema
 * has to special-case.
 */
export interface AppointmentTypeFormValues {
  title: string;
  color: string;
  duration: string;
  durationUnit: string;
  providerDurations: { providerId: string; providerName: string; minutes: string }[];
  instructions: string;
  procedures: { key: string; value: string; chip?: string }[];
}

/**
 * A whole number, as typed. Shared by both duration fields.
 *
 * Shape only — no bound of its own. The bounds live in the `superRefine` below,
 * which is the only place that knows the unit; a second minimum here meant "0"
 * and "1" answered with two different messages for the one rule.
 */
const wholeNumber = (label: string) =>
  z
    .string()
    .trim()
    .min(1, msg.required(label))
    .refine((value) => /^\d+$/.test(value), msg.invalid(label));

/**
 * Validation for the appointment type editor.
 *
 * `existingTitles` is every *other* type's title, so editing a type does not
 * trip over its own name. Two identically-named types would be
 * indistinguishable in the picker a scheduler chooses from, which is the one
 * place this list is actually read.
 */
export function buildAppointmentTypeSchema(existingTitles: string[]) {
  const taken = new Set(existingTitles.map((title) => title.trim().toLowerCase()));

  return z
    .object({
      title: z
        .string()
        .trim()
        .min(1, msg.required('Appointment Type Title'))
        .max(
          APPOINTMENT_TITLE_MAX_LENGTH,
          msg.maxLength('Appointment Type Title', APPOINTMENT_TITLE_MAX_LENGTH),
        )
        .refine(
          (value) => !taken.has(value.toLowerCase()),
          msg.exists('Appointment Type Title'),
        ),
      color: z.string().min(1, msg.select('Color Code')),
      duration: wholeNumber('Duration'),
      durationUnit: z.string().min(1, msg.select('Unit')),
      providerDurations: z.array(
        z.object({
          providerId: z.string().min(1),
          providerName: z.string().min(1),
          minutes: wholeNumber('Duration'),
        }),
      ),
      procedures: z.array(z.object({ key: z.string(), value: z.string(), chip: z.string().optional() })),
      instructions: z
        .string()
        .trim()
        .max(INSTRUCTIONS_MAX_LENGTH, msg.maxLength('Instructions', INSTRUCTIONS_MAX_LENGTH)),
    })
    /*
     * Checked in minutes rather than per-unit so one rule covers both: "9 hours"
     * and "540 minutes" are the same appointment, and only one of them would be
     * caught by a limit expressed in the unit the user happened to pick.
     */
    .superRefine((values, ctx) => {
      const minutes = Number(values.duration) * (values.durationUnit === 'hour' ? 60 : 1);
      if (!Number.isFinite(minutes)) return;

      if (minutes < MIN_DURATION_MINUTES) {
        ctx.addIssue({
          code: 'custom',
          path: ['duration'],
          message: msg.min('Duration', `${MIN_DURATION_MINUTES} minutes`),
        });
      }

      if (minutes > MAX_DURATION_MINUTES) {
        ctx.addIssue({
          code: 'custom',
          path: ['duration'],
          message: msg.max('Duration', `${MAX_DURATION_MINUTES / 60} hours`),
        });
      }

      // Per-provider overrides are always in minutes, so they are checked
      // directly against the same bounds.
      values.providerDurations.forEach((override, index) => {
        const value = Number(override.minutes);
        if (!Number.isFinite(value)) return;

        if (value < MIN_DURATION_MINUTES || value > MAX_DURATION_MINUTES) {
          ctx.addIssue({
            code: 'custom',
            path: ['providerDurations', index, 'minutes'],
            message: msg.between('Duration', MIN_DURATION_MINUTES, `${MAX_DURATION_MINUTES} minutes`),
          });
        }
      });
    });
}
