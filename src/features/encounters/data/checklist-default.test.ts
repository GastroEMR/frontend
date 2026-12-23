import { describe, expect, it } from 'vitest';
import type { DocSpec } from '../types';
import { compareDefault, defaultPatch } from './checklist-default';

const spec: DocSpec = {
  title: 'Pre-procedure checklist', version: 1, signature: null,
  sections: [{ id: 'm', title: 'Medical Conditions', columns: 3, fields: [
    { key: 'dentures', type: 'select', label: 'Dentures' },
    { key: 'glasses', type: 'select', label: 'Glasses' },
    { key: 'shunt', type: 'select', label: 'AV shunt' },
  ] }],
};

describe('checklist practice default', () => {
  it('tags each saved answer against the sheet', () => {
    const rows = compareDefault(spec, { dentures: 'NA', glasses: 'Removed', shunt: 'No' }, { dentures: '', glasses: 'Removed', shunt: 'Left arm' });
    expect(rows.map((r) => [r.key, r.tag])).toEqual([['dentures', 'fills'], ['glasses', 'answered'], ['shunt', 'differs']]);
  });

  it('reads a saved number and the typed text of it as the same answer', () => {
    const numeric: DocSpec = { ...spec, sections: [{ id: 'm', title: 'M', columns: 1, fields: [{ key: 'lastBloodSugar', type: 'number', label: 'Sugar' }] }] };
    expect(compareDefault(numeric, { lastBloodSugar: 120 }, { lastBloodSugar: '120' })[0].tag).toBe('answered');
  });

  it('fills blanks only, unless told to overwrite', () => {
    const rows = compareDefault(spec, { dentures: 'NA', shunt: 'No' }, { dentures: '', shunt: 'Left arm' });
    expect(defaultPatch(rows, false)).toEqual({ dentures: 'NA' });
    expect(defaultPatch(rows, true)).toEqual({ dentures: 'NA', shunt: 'No' });
  });
});
