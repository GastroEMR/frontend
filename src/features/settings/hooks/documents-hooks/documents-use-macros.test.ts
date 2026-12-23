import { describe, expect, it } from 'vitest';
import { fromApiMacro, toApiMacro } from './documents-use-macros';

describe('macro mapping', () => {
  it('maps the API row to the table row and the draft back to the API body', () => {
    const row = fromApiMacro({
      uuid: 'u1',
      name: 'Hypertension',
      description: 'BP controlled.',
      created_by_name: 'Ada Lovelace',
      created_at: '2026-09-21T10:00:00Z',
      updated_at: '2026-09-21T10:00:00Z',
    });
    expect(row).toEqual({
      id: 'u1',
      title: 'Hypertension',
      description: 'BP controlled.',
      createdBy: 'Ada Lovelace',
      createdAt: '2026-09-21T10:00:00Z',
    });
    expect(toApiMacro({ title: 'Prep', description: '' })).toEqual({ name: 'Prep', description: '' });
  });
});
