/**
 * Kiosk mode's lock: the path the device is held on while a patient has it.
 *
 * In `localStorage`, not React state, so typing another URL, reloading, the back
 * button or a new tab all land back on the kiosk (see `KioskLockGuard`). Only a
 * correct kiosk PIN (`KioskExitButton`) or signing out clears it.
 */
const KEY = 'dakota_kiosk_lock';
const EVENT = 'dakota:kiosk-lock';

export function getKioskLock(): string | null {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
}

function write(path: string | null): void {
  try {
    if (path) localStorage.setItem(KEY, path);
    else localStorage.removeItem(KEY);
  } catch {
    // shortcut: no storage (private mode) means no lock across reloads; the in-page overlay still holds.
  }
  globalThis.window?.dispatchEvent(new Event(EVENT));
}

export const setKioskLock = (path: string): void => write(path);
export const clearKioskLock = (): void => write(null);

/** For `useSyncExternalStore`: this tab's changes and other tabs' (`storage`). */
export function subscribeKioskLock(onChange: () => void): () => void {
  window.addEventListener(EVENT, onChange);
  window.addEventListener('storage', onChange);
  return () => {
    window.removeEventListener(EVENT, onChange);
    window.removeEventListener('storage', onChange);
  };
}
