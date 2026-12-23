import { describe, expect, it } from 'vitest';
import { msg } from '../../../lib/field-schemas';
import { checkNote } from './skip-note';

describe('checkNote', () => {
  it('asks for a note before it can be saved', () => {
    expect(checkNote('  ')).toEqual({ error: msg.required('Note') });
    expect(checkNote('x'.repeat(501))).toEqual({ error: msg.maxLength('Note', 500) });
    expect(checkNote(' Landline only ')).toEqual({ note: 'Landline only' });
  });
});
