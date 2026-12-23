import { z } from 'zod';
import { requiredPhone, text } from '../../../../lib/field-schemas';

/** Fax Report: one number and optional comments (a cover page, kept on the sent fax). Limits match Document Out. */
export const reportFaxSchema = z.object({
  faxNumber: requiredPhone('Fax Number'),
  coverComments: text('Comments', 1000),
});

export type ReportFaxValues = z.infer<typeof reportFaxSchema>;

export const REPORT_FAX_DEFAULTS: ReportFaxValues = { faxNumber: '', coverComments: '' };
