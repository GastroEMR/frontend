import { beforeEach, describe, expect, it, vi } from 'vitest';
import { clearKioskLock, getKioskLock, setKioskLock, subscribeKioskLock } from './kiosk-lock';

// Vitest runs in node here: a minimal window + localStorage is all the lock touches.
const store = new Map<string, string>();
vi.stubGlobal('localStorage', {
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => void store.set(k, v),
  removeItem: (k: string) => void store.delete(k),
});
vi.stubGlobal('window', new EventTarget());

describe('kiosk lock', () => {
  beforeEach(() => store.clear());

  it('holds the kiosk path until cleared', () => {
    expect(getKioskLock()).toBeNull();
    setKioskLock('/encounters/abc');
    expect(getKioskLock()).toBe('/encounters/abc');
    clearKioskLock();
    expect(getKioskLock()).toBeNull();
  });

  it('tells subscribers when it changes', () => {
    const onChange = vi.fn();
    const unsubscribe = subscribeKioskLock(onChange);
    setKioskLock('/kiosk');
    clearKioskLock();
    unsubscribe();
    setKioskLock('/kiosk');
    expect(onChange).toHaveBeenCalledTimes(2);
  });
});
