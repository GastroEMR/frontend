import type { PatientDocument } from '../../../sdk/schemas';
import { formatBytes, formatDate } from '../../../lib/formatters';

/** One filed document, as the table and the preview show it. */
export interface DocumentRow {
  uuid: string;
  name: string;
  type: string;
  uploadedBy: string;
  /** Display date, `MM-DD-YYYY`. */
  date: string;
  /** Raw ISO, so the Uploaded Date column sorts by instant and not by string. */
  createdAt: string;
  sizeLabel: string;
  /** "PDF", "PNG" — read off the content type. */
  formatLabel: string;
  contentType: string;
}

/** API row -> what the table and the preview show. Same shape on both sides of the counter. */
export function toDocumentRow(api: PatientDocument): DocumentRow {
  return {
    uuid: api.uuid,
    name: api.name,
    type: api.document_type || '—',
    uploadedBy: api.created_by_name || '—',
    date: formatDate(api.created_at),
    createdAt: api.created_at,
    sizeLabel: formatBytes(api.size_bytes),
    formatLabel: formatLabelOf(api.content_type),
    contentType: api.content_type || '',
  };
}

/** `application/pdf` → "PDF", `image/svg+xml` → "SVG": the file type as the desk says it. */
export function formatLabelOf(contentType: string | null | undefined): string {
  const subtype = (contentType ?? '').split('/')[1] ?? '';
  if (!subtype) return '—';
  return subtype.replace(/\+.*$/, '').toUpperCase();
}
