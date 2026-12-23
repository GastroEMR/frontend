import { z } from 'zod';
import { msg, requiredSelect, requiredShape } from '../../../lib/field-schemas';
import type { FileItem } from '../custom-fileupload/custom-fileupload';
import {
  DOCUMENT_ACCEPT,
  DOCUMENT_MAX_BYTES,
  DOCUMENT_MAX_LABEL,
  DOCUMENT_NAME_MAX,
  DOCUMENT_TYPES_LABEL,
} from './document-constants';

const EXTENSIONS = DOCUMENT_ACCEPT.split(',');

/**
 * Only what can be judged without opening the file — presence, extension,
 * size. What the bytes actually are is the server's to decide (it checks the
 * magic numbers), and a second opinion here would drift from it.
 *
 * Every file rule tolerates a null value and lets the first message own the
 * empty case: zod runs each `refine` in a chain even after an earlier one
 * fails, so a rule assuming a file was present would throw on an empty form.
 */
export const documentUploadSchema = z.object({
  // A letter or digit somewhere — '@@##$$' names nothing (the server refuses it too).
  name: requiredShape((value) => /[\p{L}\p{N}]/u.test(value), 'Document Name').max(DOCUMENT_NAME_MAX, msg.maxLength('Document Name', DOCUMENT_NAME_MAX)),
  documentType: requiredSelect('Document Type'),
  // Null until a file is chosen — the drop area starts empty. A 0-byte file
  // gets its own message (the server refuses it with the same words).
  file: z
    .custom<FileItem | null>()
    // `: boolean` stops TS inferring a type guard, which would narrow null out of the form's type.
    .refine((file): boolean => file != null, msg.select('File'))
    .refine((file) => !file || file.size > 0, 'The selected file is empty. Please choose a valid file.')
    .refine(
      (file) => !file || EXTENSIONS.some((ext) => file.name.toLowerCase().endsWith(ext)),
      msg.fileType(DOCUMENT_TYPES_LABEL),
    )
    .refine((file) => !file || file.size <= DOCUMENT_MAX_BYTES, msg.max('File', DOCUMENT_MAX_LABEL)),
});

/**
 * Editing a filed document changes its name and type, never its bytes — the
 * API ignores a `file` on the update. Same shape as the upload, so one form
 * serves both; the file simply goes unchecked.
 */
export const documentEditSchema = documentUploadSchema.extend({ file: z.custom<FileItem | null>() });

export type DocumentUploadValues = z.infer<typeof documentUploadSchema>;

export const emptyDocumentUploadValues = (): DocumentUploadValues => ({
  name: '',
  documentType: '',
  file: null,
});
