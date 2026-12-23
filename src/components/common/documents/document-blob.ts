import { apiFetchBlob, apiFetchWithMeta } from '../../../api/client';
import type { SignedDocumentUrl } from '../../../sdk/schemas';

/**
 * The bytes of a filed document, as a cacheable query.
 *
 * One key per content URL, shared by every reader of the same document: a
 * reopen costs no network. The blob is what is cached — never an object URL,
 * which the dialog creates and revokes for itself. Never stale: the row is
 * retrieve/destroy only, so the bytes behind the URL cannot change.
 */
export const documentBlobQuery = (contentUrl: string) => ({
  queryKey: ['patient-document-blob', contentUrl] as const,
  queryFn: () => apiFetchBlob(contentUrl),
  staleTime: Infinity,
  retry: false,
});

/**
 * Signed bucket URLs for the same document (`?disposition=url`): `url` saves
 * the file, `preview_url` shows it inline. The browser then reads the bucket
 * directly — a download runs natively with progress, a PDF viewer streams
 * page 1 before the last byte — and nothing crosses the API twice. Kept
 * shorter than the server's five-minute signature so a cached one is never
 * handed out dead; the Download button and the PDF preview share it.
 */
export const documentSignedUrlQuery = (contentUrl: string) => ({
  queryKey: ['patient-document-signed-url', contentUrl] as const,
  queryFn: () => apiFetchWithMeta<SignedDocumentUrl>(`${contentUrl}?disposition=url`).then((r) => r.data),
  staleTime: 4 * 60_000,
  retry: false,
});
