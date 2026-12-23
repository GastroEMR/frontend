import { describe, expect, it } from 'vitest';
import { lookupDeniedText } from './lookup-denied-hint-styles';

describe('lookupDeniedText', () => {
  it('names what is hidden and says the work goes on', () => {
    expect(lookupDeniedText('patient search')).toBe(
      "You don't have access to patient search. You can still continue.",
    );
  });
});
