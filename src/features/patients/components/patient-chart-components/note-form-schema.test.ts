import { describe, expect, it } from 'vitest';
import { emptyNoteValues, noteFormSchema } from './note-form-schema';

describe('noteFormSchema', () => {
  it('needs the note text', () => {
    expect(noteFormSchema.safeParse(emptyNoteValues({ text: '  ' })).success).toBe(false);
    expect(noteFormSchema.safeParse(emptyNoteValues({ text: 'Call first', priority: 'High' })).success).toBe(true);
  });

  it('needs a priority', () => {
    const result = noteFormSchema.safeParse(emptyNoteValues({ text: 'Call first' }));
    expect(result.success).toBe(false);
    expect(result.error?.issues[0].message).toBe('Select a Priority.');
  });
});
