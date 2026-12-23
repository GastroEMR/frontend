import { describe, expect, it } from 'vitest';
import {
  documentEditSchema,
  documentUploadSchema,
  emptyDocumentUploadValues,
  type DocumentUploadValues,
} from './document-upload-schema';
import { DOCUMENT_MAX_BYTES, DOCUMENT_MAX_LABEL, DOCUMENT_NAME_MAX, DOCUMENT_TYPES_LABEL } from './document-constants';
import { msg } from '../../../lib/field-schemas';

const file = (name: string, size = 1024) => ({ id: '1', file: new File([], name), name, size, type: '' });

/** `{ field: message }` for every failed field, `{}` when the values pass. */
const errors = (over: Partial<DocumentUploadValues>) => {
  const result = documentUploadSchema.safeParse({ ...emptyDocumentUploadValues(), ...over });
  return result.success ? {} : Object.fromEntries(result.error.issues.map((issue) => [String(issue.path[0]), issue.message]));
};

const valid = { name: 'Report', documentType: 'Lab Report', file: file('report.pdf') };

describe('documentUploadSchema', () => {
  it('needs a name, a type and a file', () => {
    expect(errors({})).toEqual({
      name: msg.required('Document Name'),
      documentType: msg.select('Document Type'),
      file: msg.select('File'),
    });
    expect(errors(valid)).toEqual({});
  });

  it('refuses a name that is only spaces or too long', () => {
    expect(errors({ ...valid, name: '   ' })).toEqual({ name: msg.required('Document Name') });
    expect(errors({ ...valid, name: 'x'.repeat(DOCUMENT_NAME_MAX + 1) })).toEqual({
      name: msg.maxLength('Document Name', DOCUMENT_NAME_MAX),
    });
    expect(errors({ ...valid, name: 'x'.repeat(DOCUMENT_NAME_MAX) })).toEqual({});
  });

  it('refuses an extension the picker does not offer, case-insensitively', () => {
    expect(errors({ ...valid, file: file('payload.exe') })).toEqual({ file: msg.fileType(DOCUMENT_TYPES_LABEL) });
    expect(errors({ ...valid, file: file('scan.JPG') })).toEqual({});
  });

  it('refuses an oversized or empty file', () => {
    expect(errors({ ...valid, file: file('big.pdf', DOCUMENT_MAX_BYTES + 1) })).toEqual({ file: msg.max('File', DOCUMENT_MAX_LABEL) });
    expect(errors({ ...valid, file: file('empty.pdf', 0) })).toEqual({ file: 'The selected file is empty. Please choose a valid file.' });
  });
});

describe('documentEditSchema', () => {
  it('still needs a name and a type, but no file — an edit never replaces the bytes', () => {
    const parsed = documentEditSchema.safeParse({ ...emptyDocumentUploadValues(), name: 'Report', documentType: 'Lab Report' });
    expect(parsed.success).toBe(true);

    const empty = documentEditSchema.safeParse(emptyDocumentUploadValues());
    expect(empty.success).toBe(false);
    expect(empty.error?.issues.map((issue) => String(issue.path[0]))).toEqual(['name', 'documentType']);
  });
});
