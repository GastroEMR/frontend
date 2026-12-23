import { ApiError } from '../api/client';

/**
 * A readable sentence from a DRF error response.
 *
 * DRF reports validation as `{ field: ["message", ...] }`, with non-field
 * problems under `detail` or `non_field_errors` — and nested serializers
 * (the patient form's `address`, its `providers[]`) as objects/arrays of the
 * same shape, so the search for the first message recurses.
 */
export function describeApiError(error: unknown, fallback: string): string {
  if (!(error instanceof ApiError) || typeof error.body !== 'object' || error.body === null) {
    return fallback;
  }

  const body = error.body as Record<string, unknown>;
  // `detail` first: when present it is the whole story, and DRF does not pair
  // it with field errors.
  if (typeof body.detail === 'string') return body.detail;

  return firstMessage(body) ?? fallback;
}

function firstMessage(value: unknown): string | undefined {
  if (typeof value === 'string') return value.length > 0 ? value : undefined;
  if (Array.isArray(value)) {
    for (const entry of value) {
      const found = firstMessage(entry);
      if (found) return found;
    }
    return undefined;
  }
  if (typeof value === 'object' && value !== null) {
    for (const entry of Object.values(value)) {
      const found = firstMessage(entry);
      if (found) return found;
    }
  }
  return undefined;
}

/**
 * The server's field-level rejections, keyed by field name — first message
 * per field, `detail`/`non_field_errors` excluded (those are sentence-shaped
 * and belong in a toast, not under a box).
 */
export function fieldErrorsFrom(error: unknown): Record<string, string> {
  if (!(error instanceof ApiError) || typeof error.body !== 'object' || error.body === null) {
    return {};
  }

  return Object.fromEntries(
    Object.entries(error.body as Record<string, unknown>)
      .filter(([field]) => field !== 'detail' && field !== 'non_field_errors')
      .map(([field, value]) => [field, Array.isArray(value) ? value[0] : value])
      .filter(([, message]) => typeof message === 'string' && message.length > 0),
  );
}

/**
 * The machine-readable `code` a booking refusal carries (`SLOT_CONFLICT`,
 * `CLINIC_CLOSED`, ...), so a caller can tell "that time has gone" from any
 * other failure. Undefined for every other error shape.
 */
export function apiErrorCode(error: unknown): string | undefined {
  if (!(error instanceof ApiError) || typeof error.body !== 'object' || error.body === null) {
    return undefined;
  }
  const code = (error.body as Record<string, unknown>).code;
  return typeof code === 'string' ? code : undefined;
}
