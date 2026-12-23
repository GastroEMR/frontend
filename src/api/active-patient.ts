/**
 * Which patient's record the portal is currently showing.
 *
 * A guarantor — a parent — can reach more than one record: their own, plus any
 * they are responsible for. This module holds the one they picked, and
 * `client.ts` turns it into the `X-Patient-Uuid` header on every
 * `/api/patient-portal/` call. The backend resolves that header in one place
 * (`patient_portal/base.py`) against the records the account may actually read.
 *
 * WHY IT LIVES IN `src/api/` AND NOT IN THE PORTAL FEATURE. A request header is
 * a transport concern, and the transport layer never imports feature code — so
 * the value has to sit on this side of that line for `client.ts` to read it.
 * The portal imports from here; nothing here imports the portal.
 *
 * WHY THIS AND NOT A STORE. It is one nullable string. Everything that changes
 * when it changes — appointments, records, billing, documents, messages — is
 * server state that TanStack Query already owns, and none of it reads this
 * value: the header changes underneath and the hooks refetch. Exactly two
 * components read it (the switcher and its banner), so there is nothing to
 * prop-drill and therefore nothing for a store to solve. `useSyncExternalStore`
 * over the subscription below is React's own primitive for this shape, and it
 * mirrors `auth-storage.ts`, which is the same kind of state — who you are,
 * persisted, cleared on sign-out — held the same way.
 */
const STORAGE_KEY = 'dakota_active_patient';

function readStored(): string | null {
  try {
    return localStorage.getItem(STORAGE_KEY);
  } catch {
    // Private mode, or storage disabled. A session that cannot remember the
    // choice still works — it just falls back to the default record.
    return null;
  }
}

let activeUuid: string | null = readStored();

/** Callers notified on every change. A `Set`, so unsubscribing is exact. */
const listeners = new Set<() => void>();

export function getActivePatientUuid(): string | null {
  return activeUuid;
}

/**
 * Point the portal at a record — or at the default one, with `null`.
 *
 * ORDER MATTERS AT THE CALL SITE. Set this BEFORE dropping the cached queries:
 * the other way round, the refetch fires with the old header and repopulates
 * the cache with the previous patient's data under the new name.
 */
export function setActivePatientUuid(next: string | null): void {
  if (next === activeUuid) return;
  activeUuid = next;
  try {
    if (next) localStorage.setItem(STORAGE_KEY, next);
    else localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Not being able to remember it is not a reason to fail the switch.
  }
  listeners.forEach((listener) => listener());
}

/** Subscribe to changes. Returns the unsubscribe, as `useSyncExternalStore` wants. */
export function subscribeActivePatient(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
