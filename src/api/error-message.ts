import { ApiError } from './client';

/**
 * Whether a request was refused by the role check. A lookup that answers this
 * is "you may not see this", not "there is nothing" — callers show a hint and
 * let the work go on rather than an empty list or a page-level error.
 */
export const isForbidden = (error: unknown): boolean =>
  error instanceof ApiError && error.status === 403;

/**
 * Backend error body: DRF's bare `{ field: ["msg"] }` / `{ detail: "msg" }`,
 * or the `{ error: { message, code, details } }` envelope.
 */
interface BackendErrorBody {
  error?: { message?: string; code?: string; details?: unknown };
  [field: string]: unknown;
}

/** "postal_code" -> "Postal code", "phone" -> "Phone". */
function humanizeField(key: string): string {
  const words = key.replace(/_/g, ' ').trim();
  return words ? words.charAt(0).toUpperCase() + words.slice(1) : key;
}

/**
 * Flatten a DRF validation `details` payload into readable "Field: message"
 * lines. Handles the shapes DRF emits: `{field: ["msg", ...]}`, nested
 * serializers (`{practice_address: {postal_code: ["msg"]}}`), bare strings and
 * `non_field_errors`.
 */
function collectDetailMessages(details: unknown, path: string[], out: string[]): void {
  if (details == null) return;
  if (typeof details === 'string') {
    const field = path[path.length - 1];
    const bare = !field || field === 'non_field_errors' || field === 'detail';
    out.push(bare ? details : `${humanizeField(field)}: ${details}`);
    return;
  }
  if (Array.isArray(details)) {
    for (const item of details) collectDetailMessages(item, path, out);
    return;
  }
  if (typeof details === 'object') {
    for (const [key, val] of Object.entries(details as Record<string, unknown>)) {
      collectDetailMessages(val, [...path, key], out);
    }
  }
}

/**
 * Extract a user-facing message from an unknown thrown value.
 * Understands this backend's `{ error: { message, code, details } }` envelope:
 * for validation failures it surfaces the specific field message(s) from
 * `details` instead of the generic "Validation failed.", and otherwise falls
 * back to the envelope message, the ApiError message, or a generic string.
 */
export function getApiErrorMessage(
  error: unknown,
  fallback = 'Something went wrong. Please try again.',
): string {
  if (error instanceof ApiError) {
    // A server error's body is a stack trace, a debug page or a proxy's
    // boilerplate — never a sentence for the person on the other side.
    if (error.status >= 500) return fallback;
    const body = error.body as BackendErrorBody | string | undefined;
    if (body && typeof body === 'object') {
      // Enveloped or bare — DRF's own 400 is `{ field: ["msg"] }` with no wrapper.
      const details = body.error ? body.error.details : body;
      // Prefer specific field messages when the backend sent validation details.
      const lines: string[] = [];
      collectDetailMessages(details, [], lines);
      if (lines.length) return lines.join(' ');
      if (body.error?.message) return body.error.message;
    }
    if (typeof body === 'string' && body.length > 0) return body;
    return error.message || fallback;
  }
  if (error instanceof Error && error.message) return error.message;
  return fallback;
}
