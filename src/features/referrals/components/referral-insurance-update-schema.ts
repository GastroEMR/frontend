import { z } from 'zod';
import { msg } from '../../../lib/field-schemas';
import { OTHER_PAYER } from '../../../lib/payer-options';

/**
 * Update insurance: the referral's payer and policy numbers, corrected against
 * what the fax said. The same rules as the Process form's coverage — a payer
 * from the list, or "Other" with its Payer ID and Name; a Member ID.
 */
export const insuranceUpdateSchema = z
  .object({
    /** A payer-master uuid, or `OTHER_PAYER`. */
    insurer: z.string(),
    insurerName: z.string(),
    /** The picked master payer's own ID and type — display, and the form's Payer Type. */
    insurerPayerId: z.string(),
    insurerPayerType: z.string(),
    otherPayerId: z.string(),
    otherPayerName: z.string(),
    memberId: z.string(),
    groupNumber: z.string(),
  })
  .superRefine((values, ctx) => {
    const missing = (path: keyof typeof values, message: string) => ctx.addIssue({ code: 'custom', path: [path], message });
    if (!values.insurer) missing('insurer', msg.select('Insurance Name'));
    if (values.insurer === OTHER_PAYER) {
      if (!values.otherPayerId.trim()) missing('otherPayerId', msg.required('Insurance ID'));
      if (!values.otherPayerName.trim()) missing('otherPayerName', msg.required('Other Insurance Name'));
    }
    if (!values.memberId.trim()) missing('memberId', msg.required('Member ID'));
  });

export type InsuranceUpdateValues = z.infer<typeof insuranceUpdateSchema>;

/** What the fax read for its insurance, as printed. */
export interface FaxInsurance {
  insurer: string;
  payerId: string;
  memberId: string;
  groupNumber: string;
}

export interface UpdateRow {
  label: string;
  fax: string;
  next: string;
  /** The update differs from the fax. */
  changes: boolean;
}

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/** Field by field: what the fax said beside what the referral will use. */
export function updateRows(fax: FaxInsurance, values: InsuranceUpdateValues): UpdateRow[] {
  const other = values.insurer === OTHER_PAYER;
  return [
    { label: 'Insurance Name', fax: fax.insurer, next: other ? values.otherPayerName : values.insurerName },
    { label: 'Insurance ID', fax: fax.payerId, next: other ? values.otherPayerId : values.insurerPayerId },
    { label: 'Member ID', fax: fax.memberId, next: values.memberId },
    { label: 'Group Number', fax: fax.groupNumber, next: values.groupNumber },
  ].map((row) => ({ ...row, changes: !same(row.fax, row.next) }));
}
