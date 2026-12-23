import { z } from 'zod';
import { requiredPhone, text } from '../../../lib/field-schemas';

/** SRFax's cover-page templates, as it names them. */
export const COVER_PAGE_OPTIONS = ['Basic', 'Standard', 'Company', 'Personal'];

/** Forward Selected Fax: where it goes, reference, retries, and an optional cover page on one of SRFax's templates. */
export const forwardSchema = z.object({
  toFaxNumber: requiredPhone('Fax Number'),
  reference: text('Reference', 64),
  retries: z.string(),
  includeCover: z.boolean(),
  coverPage: z.string(),
  coverTo: text('To Name', 150),
  coverOrganization: text('Organization', 150),
  coverFrom: text('From', 150),
  coverSubject: text('Subject', 150),
  coverComments: text('Comments', 1000),
});

export type ForwardFormValues = z.infer<typeof forwardSchema>;

/** Blank form; From is the person forwarding (SRFax fills in the account holder). */
export const forwardDefaults = (from: string): ForwardFormValues => ({
  toFaxNumber: '',
  reference: '',
  retries: '3',
  includeCover: false,
  coverPage: 'Company',
  coverTo: '',
  coverOrganization: '',
  coverFrom: from,
  coverSubject: '',
  coverComments: '',
});
