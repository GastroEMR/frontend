/**
 * The credentials of a sign-in that is waiting for its emailed code, so the
 * code screen can ask for a fresh one without sending the user back.
 *
 * Memory only: never written to storage, router state or history. It expires
 * on its own (`TTL_MS`, a little over the code's lifetime) and is cleared when
 * the sign-in completes or the user leaves the flow. A reload drops it, and
 * the code screen then falls back to the sign-in form.
 *
 * A fresh code still needs the password, so no endpoint exists that mails a
 * code to an address alone.
 */
const TTL_MS = 10 * 60 * 1000;

let pending: { email: string; password: string; expiresAt: number } | null = null;

export function setPendingLogin(email: string, password: string): void {
  pending = { email, password, expiresAt: Date.now() + TTL_MS };
}

export function getPendingLogin(email: string): { email: string; password: string } | null {
  if (!pending || pending.expiresAt < Date.now() || pending.email !== email) {
    pending = null;
    return null;
  }
  return { email: pending.email, password: pending.password };
}

export function clearPendingLogin(): void {
  pending = null;
}
