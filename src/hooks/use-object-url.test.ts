import { describe, expect, it } from 'vitest';
import { objectUrlKey, versionedPath } from './use-object-url';

/**
 * The cache is keyed by path, and the path is stable while the image behind
 * it changes — so the version the caller folds in is what makes a replaced
 * avatar or card a fresh fetch rather than five minutes of the old one.
 */
describe('useObjectUrl cache key', () => {
  it('is the same for the same path', () => {
    expect(objectUrlKey('/api/patients/p/avatar/')).toEqual(objectUrlKey('/api/patients/p/avatar/'));
  });

  it('changes with the version folded into the path', () => {
    const before = objectUrlKey(versionedPath('/api/patients/p/avatar/', 'https://bucket/avatars/a.png'));
    const after = objectUrlKey(versionedPath('/api/patients/p/avatar/', 'https://bucket/avatars/b.png'));

    expect(before).not.toEqual(after);
    expect(before[1]).toBe('/api/patients/p/avatar/?v=https%3A%2F%2Fbucket%2Favatars%2Fa.png');
  });

  it('leaves a path without a version alone', () => {
    expect(versionedPath('/api/x/', undefined)).toBe('/api/x/');
    expect(versionedPath('/api/x/', '')).toBe('/api/x/');
  });
});
