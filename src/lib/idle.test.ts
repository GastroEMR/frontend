import { beforeEach, describe, expect, it } from 'vitest';
import { idleLimitMs, idleRemainingMs, isIdleExpired, markActivity } from './idle';

// No refresh cookie in the node env, so the limit is the fallback.
const IDLE_LIMIT_MS = idleLimitMs();

const store = new Map<string, string>();
Object.defineProperty(globalThis, 'localStorage', {
  configurable: true,
  value: {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => void store.set(key, value),
    removeItem: (key: string) => void store.delete(key),
  },
});

describe('idle', () => {
  beforeEach(() => store.clear());

  it('counts down from the last activity', () => {
    markActivity(true, 1_000_000);
    expect(idleRemainingMs(1_000_000 + 60_000)).toBe(IDLE_LIMIT_MS - 60_000);
    expect(isIdleExpired(1_000_000 + IDLE_LIMIT_MS - 1)).toBe(false);
    expect(isIdleExpired(1_000_000 + IDLE_LIMIT_MS)).toBe(true);
  });

  it('throttles ordinary activity but not a forced mark', () => {
    markActivity(true, 2_000_000);
    markActivity(false, 2_001_000); // inside the throttle: ignored
    expect(idleRemainingMs(2_001_000)).toBe(IDLE_LIMIT_MS - 1_000);
    markActivity(true, 2_002_000);
    expect(idleRemainingMs(2_002_000)).toBe(IDLE_LIMIT_MS);
  });

  it('starts the clock when there is no stamp yet', () => {
    expect(idleRemainingMs(3_000_000)).toBe(IDLE_LIMIT_MS);
    expect(isIdleExpired(3_000_000 + IDLE_LIMIT_MS)).toBe(true);
  });
});
