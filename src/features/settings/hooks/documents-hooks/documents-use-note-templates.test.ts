import { describe, expect, it } from 'vitest';
import { copyName } from './documents-use-note-templates';

describe('copyName', () => {
  it('numbers copies instead of stacking the suffix', () => {
    expect(copyName('GI Visit', ['GI Visit'])).toBe('GI Visit (copy)');
    expect(copyName('GI Visit', ['GI Visit', 'GI Visit (copy)'])).toBe('GI Visit (copy 2)');
    expect(copyName('GI Visit (copy)', ['GI Visit', 'gi visit (COPY)', 'GI Visit (copy 2)'])).toBe('GI Visit (copy 3)');
    expect(copyName('4 (copy) (copy)', ['4 (copy) (copy)'])).toBe('4 (copy)');
  });

  it('shortens a long name so the copy still fits in 255 characters', () => {
    const long = 'A'.repeat(250);
    const first = copyName(long, [long]);
    expect(first).toBe(`${'A'.repeat(248)} (copy)`);
    expect(first).toHaveLength(255);
    const second = copyName(long, [long, first]);
    expect(second).toBe(`${'A'.repeat(246)} (copy 2)`);
    expect(copyName(first, [long, first, second])).toBe(`${'A'.repeat(246)} (copy 3)`);
  });
});
