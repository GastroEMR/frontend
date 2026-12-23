/**
 * Orval mutator seam. Every generated SDK call routes through here, so all
 * transport concerns (cookies, error handling) stay in
 * `./client.ts` — code Orval never overwrites.
 *
 * Orval (`client: 'react-query'`, `httpClient: 'fetch'`) calls
 * `mutator(url, init)` where `init` is a `RequestInit`-ish object
 * (`method`, `headers`, a pre-encoded `body`). We map that onto
 * `apiFetchWithMeta` and return the wrapped `{ data, status, headers }`
 * envelope so Orval's generated return types are accurate at runtime.
 */
import { apiFetchWithMeta, ApiError, type ApiRequest } from './client';

export type ErrorType<E> = ApiError & { body: E };
export type BodyType<B> = B;

export interface MutatorInit extends Omit<RequestInit, 'body'> {
  body?: BodyInit | URLSearchParams | null;
}

export async function mutator<T>(url: string, init: MutatorInit = {}): Promise<T> {
  const method = (init.method ?? 'GET').toUpperCase();

  // Normalize headers (Headers | array | record) → record, detect form encoding.
  const headersRecord: Record<string, string> = {};
  if (init.headers) {
    if (init.headers instanceof Headers) {
      init.headers.forEach((v, k) => {
        headersRecord[k] = v;
      });
    } else if (Array.isArray(init.headers)) {
      for (const [k, v] of init.headers) headersRecord[k] = v;
    } else {
      Object.assign(headersRecord, init.headers as Record<string, string>);
    }
  }
  const ct = (headersRecord['Content-Type'] ?? headersRecord['content-type'] ?? '').toLowerCase();
  const form = ct.startsWith('application/x-www-form-urlencoded');

  const request: ApiRequest = {
    method,
    headers: headersRecord,
    signal: init.signal ?? undefined,
    form,
  };
  if (init.body !== undefined) request.body = init.body as ApiRequest['body'];

  void ApiError; // keep import live; ApiError thrown by the fetcher passes through
  return (await apiFetchWithMeta(url, request)) as T;
}

export default mutator;
