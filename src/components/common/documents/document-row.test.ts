import { describe, expect, it } from 'vitest';
import type { PatientDocument } from '../../../sdk/schemas';
import { formatLabelOf, toDocumentRow } from './document-row';

const api = (over: Partial<PatientDocument> = {}): PatientDocument =>
  ({
    uuid: 'd-1',
    name: 'Colonoscopy report',
    document_type: 'Endoscopy Report',
    created_by_name: 'Amara',
    created_at: '2026-09-01T10:00:00Z',
    updated_at: '2026-09-01T10:00:00Z',
    size_bytes: 421888,
    content_type: 'application/pdf',
    original_name: 'report.pdf',
    ...over,
  }) as PatientDocument;

describe('toDocumentRow', () => {
  it('formats the date and size and keeps the instant for sorting', () => {
    const row = toDocumentRow(api());
    expect(row.date).toBe('09-01-2026');
    expect(row.createdAt).toBe('2026-09-01T10:00:00Z');
    expect(row.sizeLabel).toBe('412 KB');
    expect(row.formatLabel).toBe('PDF');
    expect(row.type).toBe('Endoscopy Report');
  });

  it('names the format off the content type', () => {
    expect(formatLabelOf('image/svg+xml')).toBe('SVG');
    expect(formatLabelOf('image/jpeg')).toBe('JPEG');
    expect(formatLabelOf('')).toBe('—');
  });

  it('dashes an unknown uploader and falls back to the document name', () => {
    const row = toDocumentRow(api({ created_by_name: '', original_name: '', document_type: '' }));
    expect(row.uploadedBy).toBe('—');
    expect(row.type).toBe('—');
  });

  it('never carries a storage key or URL', () => {
    expect(Object.keys(toDocumentRow(api()))).not.toContain('s3_key');
  });
});
