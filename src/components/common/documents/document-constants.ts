import { formatBytes } from '../../../lib/formatters';

/** What a filed document is. Mirrors the backend's `DocumentType` labels. */
export const DOCUMENT_TYPES = [
  'Progress Note',
  'Therapy Note',
  'Intake Form',
  'Consent Form',
  'Referral Letter',
  'Lab Report',
  'Pathology Report',
  'Endoscopy Report',
  'Imaging Report',
  'Discharge Summary',
  'Insurance Card',
  'Correspondence',
  'Other',
];

export const DOCUMENT_ACCEPT = '.pdf,.jpg,.jpeg,.png,.svg,.gif';
/** Matches `GCS_DOCUMENT_MAX_BYTES` — the server refuses anything larger. */
export const DOCUMENT_MAX_BYTES = 10 * 1024 * 1024;
/** One wording for the helper text and the errors, so they cannot drift. */
export const DOCUMENT_TYPES_LABEL = 'PDF, JPEG, PNG, GIF or SVG';
export const DOCUMENT_MAX_LABEL = formatBytes(DOCUMENT_MAX_BYTES);
export const DOCUMENT_NAME_MAX = 255;
