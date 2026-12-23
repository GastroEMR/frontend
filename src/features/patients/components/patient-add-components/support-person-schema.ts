import { z } from 'zod';
import { ApiError } from '../../../../api/client';
import { optionalEmail, required, requiredPhone, requiredSelect } from '../../../../lib/field-schemas';

/**
 * Relationship, name and contact number are the three things an emergency
 * call needs, so all three are required. Neither permission is pre-ticked: an
 * access permission nobody granted must not arrive granted.
 */
export const supportPersonSchema = z.object({
  firstName: required('First Name'),
  lastName: required('Last Name'),
  relationship: requiredSelect('Relationship to Patient'),
  phone: requiredPhone('Contact Number'),
  email: optionalEmail('Email'),
  emergency: z.boolean(),
  hipaa: z.boolean(),
});

export type SupportPersonValues = z.infer<typeof supportPersonSchema>;

/** A contact number as the API compares it: digits only. */
export const phoneDigits = (phone: string) => phone.replace(/\D/g, '');

/**
 * The numbers a save was refused for. The API marks each offending support
 * person row (`support_persons: [{}, {phone: […]}]`) — a number repeated on
 * this chart — and the section shows those
 * numbers in red until they are edited.
 */
export function refusedSupportPhones(error: unknown, rows: { phone: string }[]): string[] {
  if (!(error instanceof ApiError)) return [];
  const list = (error.body as { support_persons?: unknown } | null)?.support_persons;
  if (!Array.isArray(list)) return [];
  return rows
    .filter((_, index) => Boolean((list[index] as { phone?: unknown } | undefined)?.phone))
    .map((row) => phoneDigits(row.phone));
}
