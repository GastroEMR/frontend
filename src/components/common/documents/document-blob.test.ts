import { describe, expect, it, vi } from 'vitest';

vi.mock('../../../api/client', () => ({
  apiFetchBlob: vi.fn((path: string) => Promise.resolve(new Blob([path]))),
  apiFetchWithMeta: vi.fn((path: string) =>
    Promise.resolve({ data: { url: `signed:${path}`, preview_url: 'p', expires_in: 300 }, status: 200, headers: new Headers() })),
}));

import { apiFetchBlob, apiFetchWithMeta } from '../../../api/client';
import { documentBlobQuery, documentSignedUrlQuery } from './document-blob';

const CONTENT = '/api/patients/p/documents/d/content/';

describe('documentBlobQuery', () => {
  it('keys the cache by content URL and never goes stale', async () => {
    const query = documentBlobQuery(CONTENT);

    expect(query.queryKey).toEqual(['patient-document-blob', CONTENT]);
    expect(query.staleTime).toBe(Infinity);
    await query.queryFn();
    expect(apiFetchBlob).toHaveBeenCalledWith(CONTENT);
  });
});

describe('documentSignedUrlQuery', () => {
  it('asks the same route for its signed URLs and caches them under the signature lifetime', async () => {
    const query = documentSignedUrlQuery(CONTENT);

    expect(query.queryKey).toEqual(['patient-document-signed-url', CONTENT]);
    expect(query.staleTime).toBeLessThan(300_000);
    expect(await query.queryFn()).toEqual({ url: `signed:${CONTENT}?disposition=url`, preview_url: 'p', expires_in: 300 });
    expect(apiFetchWithMeta).toHaveBeenCalledWith(`${CONTENT}?disposition=url`);
  });
});
