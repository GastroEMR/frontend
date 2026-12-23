import { describe, expect, it } from 'vitest';
import { pickEmpty } from './empty-state';

describe('pickEmpty', () => {
  it('ranks error > filtered > searched > empty', () => {
    expect(pickEmpty({ error: true, filtered: true, searched: true }).title).toBe("Couldn't load records");
    expect(pickEmpty({ filtered: true, searched: true }).title).toBe('No results found');
    expect(pickEmpty({ searched: true }).title).toBe('No search results found');
    expect(pickEmpty({}).title).toBe('No records found');
  });
});
