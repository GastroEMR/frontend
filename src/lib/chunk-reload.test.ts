import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { isChunkLoadError, reloadForNewBuild } from './chunk-reload';

describe('an expired chunk', () => {
  it('is told apart from any other error, in each browser\'s wording', () => {
    expect(isChunkLoadError(new TypeError('Failed to fetch dynamically imported module: https://x/assets/page-1a2b.js'))).toBe(true);
    expect(isChunkLoadError(new TypeError('Importing a module script failed.'))).toBe(true); // Safari
    expect(isChunkLoadError(new TypeError('error loading dynamically imported module'))).toBe(true); // Firefox
    expect(isChunkLoadError(new Error('Unable to preload CSS for /assets/page.css'))).toBe(true);
    expect(isChunkLoadError(new TypeError("Cannot read properties of undefined (reading 'map')"))).toBe(false);
    expect(isChunkLoadError(undefined)).toBe(false);
  });

  describe('reloads onto the new build', () => {
    const reload = vi.fn();
    const store = new Map<string, string>();
    beforeEach(() => {
      store.clear();
      reload.mockClear();
      vi.stubGlobal('window', { location: { reload } });
      vi.stubGlobal('sessionStorage', { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v) });
    });
    afterEach(() => vi.unstubAllGlobals());

    it('once a minute at most, so a broken deploy cannot loop', () => {
      expect(reloadForNewBuild()).toBe(true);
      expect(reloadForNewBuild()).toBe(false);
      expect(reload).toHaveBeenCalledTimes(1);
    });
  });
});
