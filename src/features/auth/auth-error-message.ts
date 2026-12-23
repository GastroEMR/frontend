import { ApiError } from '../../api/client';
import { getApiErrorMessage } from '../../api/error-message';

/**
 * `ApiError`'s constructor defaults its message to `HTTP <status>` when the
 * caller passes none, which `client.ts` never does. So this exact shape is the
 * tell that a response carried no displayable body.
 */
const BARE_STATUS = /^HTTP \d+$/;

/**
 * Read a message out of a plain DRF error body.
 *
 * Dakota's auth endpoints answer in two different shapes depending on the view:
 * the project envelope (`{error: {message, details}}`, which
 * `getApiErrorMessage` already understands) and stock DRF — `{detail: "..."}`
 * for non-field errors, `{email: ["..."]}` for field errors. This covers the
 * second, which `getApiErrorMessage` walks straight past.
 */
function fromDrfBody(error: unknown): string | null {
  if (!(error instanceof ApiError)) return null;
  if (!error.body || typeof error.body !== 'object') return null;

  const body = error.body as Record<string, unknown>;
  if (typeof body.detail === 'string' && body.detail) return body.detail;

  const firstFieldError = Object.values(body).find(
    (value) => Array.isArray(value) && typeof value[0] === 'string',
  );
  return Array.isArray(firstFieldError) ? (firstFieldError[0] as string) : null;
}

/**
 * Message for a failed auth call, preferring whatever the backend actually said
 * over any wording of ours.
 *
 * `fallback` is used only when the response carried nothing displayable. That
 * is not a rare path for the password-reset endpoints: their OpenAPI schema
 * types every response body as `void`, and on an empty body
 * `getApiErrorMessage` degrades to `ApiError.message` — the literal string
 * "HTTP 400", which must never reach a user.
 */
export function describeAuthError(error: unknown, fallback: string): string {
  // DRF first: on a sign-in form the field is obvious, so no "Email:" prefix.
  const fromDrf = fromDrfBody(error);
  if (fromDrf) return fromDrf;

  const fromEnvelope = getApiErrorMessage(error, '');
  if (fromEnvelope && !BARE_STATUS.test(fromEnvelope)) return fromEnvelope;

  // Nothing usable came back — say something the user can act on.
  if (error instanceof ApiError && error.status === 429) {
    return 'Too many attempts. Please wait a few minutes and try again.';
  }
  return fallback;
}
