import { z } from 'zod';
import type { FileItem } from '../../../components/common/custom-fileupload/custom-fileupload';
import { msg, requiredPhone, text } from '../../../lib/field-schemas';

/** SRFax redials a busy line up to this many times. */
export const RETRY_OPTIONS = ['0', '1', '2', '3', '4', '5', '6'];
export const MAX_NUMBERS = 20;
export const MAX_FILES = 10;
/** PDF only: what is sent is kept and shown as one PDF, exactly as it went (the API checks too). */
export const SEND_ACCEPT = '.pdf,application/pdf';

/**
 * Document Out → Send a Fax. A single fax goes to one number, a broadcast to
 * several; the cover page asks for its fields only when it is on.
 */
export const sendFaxSchema = z.object({
  faxType: z.enum(['SINGLE', 'BROADCAST']),
  numbers: z.array(z.object({ value: requiredPhone('Fax Number') })).min(1).max(MAX_NUMBERS),
  reference: text('Reference', 64),
  retries: z.string(),
  includeCover: z.boolean(),
  coverTo: text('To', 150),
  coverSubject: text('Subject', 150),
  coverComments: text('Comments', 1000),
  files: z.array(z.custom<FileItem>()).min(1, msg.select('File')).max(MAX_FILES),
});

/** The same form when its pages were picked in the page builder: an uploaded PDF is then an extra, not a must. */
export const builtFaxSchema = sendFaxSchema.extend({ files: z.array(z.custom<FileItem>()).max(MAX_FILES) });

export type SendFaxValues = z.infer<typeof sendFaxSchema>;

export const SEND_FAX_DEFAULTS: SendFaxValues = {
  faxType: 'SINGLE',
  numbers: [{ value: '' }],
  reference: '',
  retries: '3',
  includeCover: false,
  coverTo: '',
  coverSubject: '',
  coverComments: '',
  files: [],
};
