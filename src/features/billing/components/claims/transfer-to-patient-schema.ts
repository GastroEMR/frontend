import { z } from 'zod';
import { msg, required } from '../../../../lib/field-schemas';
import type { ClaimLine, Transfer } from '../../../../sdk/schemas';
import { isMoney } from '../billing-format';

const cents = (value: number) => Math.round(value * 100) / 100;

/** What a line has already moved to the patient. */
export const transferredOf = (line: ClaimLine) => Number(line.transferred_to_patient);

/** What the payer left on a line: charge − paid − adjusted − patient responsibility − already transferred. */
export const lineRemaining = (line: ClaimLine) =>
  Math.max(0, cents(Number(line.charge) - Number(line.paid) - Number(line.adjusted) - Number(line.patient_responsibility) - transferredOf(line)));

export const claimRemaining = (lines: readonly ClaimLine[]) => cents(lines.reduce((sum, line) => sum + lineRemaining(line), 0));

/** Reason + one amount per line, each at most what the line has left. */
export const buildTransferSchema = (remaining: number[]) => z
  .object({
    reason: required('Reason').max(255, msg.maxLength('Reason', 255)),
    lines: z.array(z.object({ line: z.string(), amount: z.string().trim() })),
  })
  .superRefine((values, ctx) => {
    let total = 0;
    values.lines.forEach((row, index) => {
      if (!row.amount) return;
      if (!isMoney(row.amount)) {
        ctx.addIssue({ code: 'custom', path: ['lines', index, 'amount'], message: msg.invalid('Amount') });
        return;
      }
      if (Number(row.amount) > remaining[index]) {
        ctx.addIssue({ code: 'custom', path: ['lines', index, 'amount'], message: msg.max('Amount', remaining[index].toFixed(2)) });
      }
      total += Number(row.amount);
    });
    if (total <= 0) ctx.addIssue({ code: 'custom', path: ['lines'], message: msg.min('Amount', '0.01') });
  });

export type TransferValues = z.infer<ReturnType<typeof buildTransferSchema>>;

/** Every line, its amount defaulting to what it has left. */
export const transferDefaults = (lines: readonly ClaimLine[]): TransferValues => ({
  reason: '',
  lines: lines.map((line) => ({ line: line.uuid, amount: lineRemaining(line) ? lineRemaining(line).toFixed(2) : '' })),
});

/** The POST body: only the lines that move money. */
export const toTransferPayload = (values: TransferValues): Transfer => ({
  reason: values.reason.trim(),
  lines: values.lines.filter((row) => Number(row.amount) > 0).map((row) => ({ line: row.line, amount: row.amount })),
});
