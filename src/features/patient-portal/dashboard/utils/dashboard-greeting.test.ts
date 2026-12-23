import { describe, expect, it } from 'vitest';
import { greetingSummary, plural } from './dashboard-greeting';

const FALLBACK = 'Everything is up to date.';

describe('greetingSummary', () => {
  it('joins three counts with commas and a final "and"', () => {
    expect(greetingSummary({ appointments: 2, forms: 1, unread: 3 }, FALLBACK)).toBe(
      'You have 2 upcoming appointments, 1 form to complete and 3 unread notifications.',
    );
  });

  it('uses no comma for two', () => {
    expect(greetingSummary({ appointments: 1, forms: 0, unread: 2 }, FALLBACK)).toBe(
      'You have 1 upcoming appointment and 2 unread notifications.',
    );
  });

  it('states a single count on its own', () => {
    expect(greetingSummary({ appointments: 0, forms: 1, unread: 0 }, FALLBACK)).toBe(
      'You have 1 form to complete.',
    );
  });

  it('falls back to the practice copy when nothing is outstanding', () => {
    // Never "You have ." — the empty case is why the fallback exists.
    expect(greetingSummary({ appointments: 0, forms: 0, unread: 0 }, FALLBACK)).toBe(FALLBACK);
  });

  it('singularises on one and pluralises on everything else', () => {
    expect(plural(1, 'form')).toBe('form');
    expect(plural(0, 'form')).toBe('forms');
    expect(plural(2, 'form')).toBe('forms');
  });
});
