import { describe, expect, it } from 'vitest';
import { consentBlocks } from './consent-blocks';

describe('consentBlocks', () => {
  it('reads headings, groups bullet runs and keeps plain prose as is', () => {
    expect(consentBlocks(['## Your rights', 'Intro', '- one', '- two', '### Sub', '- three', 'Plain - not a bullet'])).toEqual([
      { kind: 'section', text: 'Your rights' },
      { kind: 'text', text: 'Intro' },
      { kind: 'list', items: ['one', 'two'] },
      { kind: 'subsection', text: 'Sub' },
      { kind: 'list', items: ['three'] },
      { kind: 'text', text: 'Plain - not a bullet' },
    ]);
  });

  it('leaves an unmarked document as paragraphs', () => {
    expect(consentBlocks(['A', 'B'])).toEqual([{ kind: 'text', text: 'A' }, { kind: 'text', text: 'B' }]);
  });
});
