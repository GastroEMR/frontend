import { z } from 'zod';
import { msg } from '../../../../lib/field-schemas';
import type { FileItem } from '../../../../components/common/custom-fileupload/custom-fileupload';
import { IMPORT_MAX_BYTES } from '../../constants/master-constants/master-import-constants';

/** The values the Upload Data drawer collects. */
export interface UploadDataValues {
  /** Null until a file is chosen — the drop area starts empty. */
  file: FileItem | null;
  /** `EntityEnum` value: which code master the file belongs to. */
  entity: string;
}

/**
 * Validation for the Data Import upload form.
 *
 * Only what can be judged without opening the file — presence, extension, size.
 * Everything about the contents (headers, code formats, categories, encoding) is
 * the API's to decide, and guessing at it here would mean two sets of rules
 * drifting apart.
 *
 * Every file rule tolerates a null value and lets the first message own the
 * empty case — zod runs each `refine` in a chain even after an earlier one
 * fails, so a rule that assumed a file was present would throw on an empty form.
 */
export const uploadDataSchema = z.object({
  file: z
    .custom<FileItem | null>()
    .refine((file) => file != null, msg.select('CSV File'))
    // Checked on the name rather than the MIME type: browsers report CSVs
    // inconsistently (text/csv, application/vnd.ms-excel, or nothing at all
    // depending on OS and what has Excel registered), so the extension is the
    // more reliable signal.
    .refine(
      (file) => !file || file.name.toLowerCase().endsWith('.csv'),
      'Upload a CSV file.',
    )
    .refine((file) => !file || file.size <= IMPORT_MAX_BYTES, msg.max('CSV File', '5 MB'))
    .refine((file) => !file || file.size > 0, 'That file is empty.'),
  entity: z.string().min(1, msg.select('Entity Type')),
});
