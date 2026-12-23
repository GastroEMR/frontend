import { z } from 'zod';
import { msg } from '../../../lib/field-schemas';
import type { DocSpec, SpecField } from '../types';
import { isFutureTime, type LogDay } from '../constants/logs';
import { fieldsOf, rangeError } from './spec-values';

/**
 * A document's zod schema, built from the server's spec (the same idea as
 * `buildLogSchema` for the logs). It checks what can be WRONG with an answer
 * — a number off its range, text past its length — and nothing about what is
 * missing: a document autosaves half-filled, and what is still to answer is
 * the footer's count (`outstandingOf`), as the design shows it, not a red
 * error under every blank field.
 */
function fieldRule(field: SpecField, day?: LogDay): z.ZodTypeAny {
  if (field.type === 'time' && field.not_future && day) {
    // Mirrors the server's `is_future` (KAN-1985): today's case cannot name a time that has not come.
    return z.unknown().superRefine((value, ctx) => {
      if (typeof value === 'string' && value && isFutureTime(value, day)) {
        ctx.addIssue({ code: 'custom', message: `${field.label} cannot be in the future.` });
      }
    });
  }
  if (field.type === 'number') {
    return z.unknown().superRefine((value, ctx) => {
      const error = rangeError(field, value);
      if (error) ctx.addIssue({ code: 'custom', message: error });
    });
  }
  if ((field.type === 'text' || field.type === 'textarea') && field.max_length) {
    const max = field.max_length;
    return z.unknown().superRefine((value, ctx) => {
      if (typeof value === 'string' && value.length > max) ctx.addIssue({ code: 'custom', message: msg.maxLength(field.label, max) });
    });
  }
  return z.unknown();
}

/** `day` — the encounter's day, for the `not_future` times; without it they are not judged. */
export function buildDocSchema(spec: DocSpec, day?: LogDay) {
  return z.object(Object.fromEntries(fieldsOf(spec).map((f) => [f.key, fieldRule(f, day)]))).passthrough();
}

export type DocSchema = ReturnType<typeof buildDocSchema>;
