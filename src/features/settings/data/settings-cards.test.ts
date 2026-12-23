import { describe, expect, it } from 'vitest';
import { settingsCards } from './settings-cards';

/**
 * Structural guards on the settings grid config. The page and card component
 * hold no logic worth testing — they map over this array — so the invariants
 * that array has to satisfy are what's worth pinning down.
 */
describe('settingsCards', () => {
  it('gives every card a unique id, which the grid uses as its React key', () => {
    const ids = settingsCards.map((card) => card.id);

    expect(new Set(ids).size).toBe(ids.length);
  });

  it('gives every row a unique route, which the card uses as its React key', () => {
    const routes = settingsCards.flatMap((card) => card.items.map((item) => item.to));

    expect(new Set(routes).size).toBe(routes.length);
  });

  it('nests every row under its own card id, so the group is recoverable from the URL', () => {
    for (const card of settingsCards) {
      for (const item of card.items) {
        expect(item.to).toMatch(new RegExp(`^/settings/${card.id}/[a-z0-9-]+$`));
      }
    }
  });

  it('leaves no card without rows — an empty card would render as a bare header', () => {
    for (const card of settingsCards) {
      expect(card.items.length).toBeGreaterThan(0);
    }
  });

  it('routes every row under /settings, so the section placeholder catches them all', () => {
    const routes = settingsCards.flatMap((card) => card.items.map((item) => item.to));

    expect(routes.every((route) => route.startsWith('/settings/'))).toBe(true);
  });
});
