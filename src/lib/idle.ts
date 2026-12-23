/**
 * Automatic logoff: when the user last did something, and how long is left.
 *
 * The stamp lives in `localStorage` so every tab shares one clock — working in
 * one tab keeps the others signed in, and a tab left open cannot outlive the
 * rest. It is compared against the wall clock rather than counted down by a
 * timer, so a laptop that slept through the limit is over it on waking.
 *
 * The limit is the backend's `IDLE_TIMEOUT_MINUTES`, read off the refresh token
 * (`idleLimitSeconds`) so there is one place to change it. That token lives the
 * same length plus a margin, which is what makes the logoff hold when this code
 * is not running.
 */
import { idleLimitSeconds } from '../api/auth-tokens';

const KEY = 'dakota_last_activity';

/** The backend's default, for a token minted before it carried the limit. */
const FALLBACK_LIMIT_MS = 1440 * 60_000;
export const idleLimitMs = (): number => {
  const seconds = idleLimitSeconds();
  return seconds && seconds > 0 ? seconds * 1000 : FALLBACK_LIMIT_MS;
};
/** Activity is frequent; one write every few seconds is plenty. */
const WRITE_EVERY_MS = 5_000;

let lastWrite = 0;

function read(): number | null {
  try {
    const at = Number(localStorage.getItem(KEY));
    return at > 0 ? at : null;
  } catch {
    return null;
  }
}

/** Record activity now. `force` skips the throttle (sign-in). */
export function markActivity(force = false, now = Date.now()): void {
  if (!force && now - lastWrite < WRITE_EVERY_MS) return;
  lastWrite = now;
  try {
    localStorage.setItem(KEY, String(now));
  } catch {
    // No storage (private mode): nothing to compare against, so no idle logoff here; the server's still holds.
  }
}

/** Milliseconds until logoff; zero or less means the limit has passed. */
export function idleRemainingMs(now = Date.now()): number {
  const at = read();
  // No stamp: a session from before this existed, or no storage. Start the clock now.
  if (at === null) {
    markActivity(true, now);
    return idleLimitMs();
  }
  return at + idleLimitMs() - now;
}

export const isIdleExpired = (now = Date.now()): boolean => idleRemainingMs(now) <= 0;
