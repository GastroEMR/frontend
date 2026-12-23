import { describe, expect, it } from 'vitest';
import { chipsStillInText } from './checklist-rules';

describe('chipsStillInText', () => {
  it('keeps the chips the edited line still names (KAN-1852)', () => {
    expect(chipsStillInText('18G Left AC', ['18G', 'Left AC', '2 trials'])).toEqual(['18G', 'Left AC']);
  });

  it('matches whole words only, case-insensitively', () => {
    expect(chipsStillInText('22G left ac - 1 trials', ['1 trial', 'Left AC', '2G'])).toEqual(['Left AC']);
    expect(chipsStillInText('18G - 5+ trials', ['5+ trials'])).toEqual(['5+ trials']);
  });

  it('drops everything when the line is cleared', () => {
    expect(chipsStillInText('', ['18G', 'Left AC'])).toEqual([]);
  });
});
