import { describe, expect, it } from 'vitest';
import { toCsv } from '../../../lib/csv';
import type { CountSheetRow } from '../types';
import { CSV_COLUMNS, PRINT_COLUMNS } from './count-sheet-columns';

const filed: CountSheetRow = {
  id: 'line-1',
  filed: true,
  medicationId: 'm1',
  medicationName: 'Morphine',
  medicationStrength: '10',
  unit: 'mg',
  medicationCategory: 'Opioid',
  medicationIsActive: true,
  countDate: '2026-09-17',
  startCount: 10,
  added: 2,
  given: 3,
  givenBy: 'A. Nurse',
  wasted: 1,
  witness: 'B. Nurse',
  endCount: 8,
  expectedEnd: 8,
  discrepancy: 0,
  startNurse1: 'AM',
  startNurse2: 'JD',
  startConfirmedAt: '2026-09-17T08:00:00Z',
  endNurse1: 'AM',
  endNurse2: 'RK',
  endConfirmedAt: '2026-09-17T17:00:00Z',
  lockedAt: '2026-09-17T17:05:00Z',
  lockedBy: 'Ada Lovelace',
  note: '',
};

const unfiled: CountSheetRow = {
  ...filed,
  id: null,
  filed: false,
  startCount: null,
  added: 0,
  given: 0,
  givenBy: '',
  wasted: 0,
  witness: '',
  endCount: null,
  expectedEnd: 0,
  discrepancy: null,
  startNurse1: '',
  startNurse2: '',
  startConfirmedAt: null,
  endNurse1: '',
  endNurse2: '',
  endConfirmedAt: null,
  lockedAt: null,
  lockedBy: '',
};

describe('count sheet columns', () => {
  it('reads a filed, locked row off its saved fields', () => {
    expect(PRINT_COLUMNS.map((column) => column.value(filed))).toEqual([
      'Morphine 10 mg', 'mg', 10, 2, 3, 'A. Nurse', 1, 'B. Nurse', 8, 8, 0, 'Yes',
    ]);
  });

  it('leaves an unfiled row blank rather than dashed', () => {
    const values = PRINT_COLUMNS.map((column) => column.value(unfiled));
    expect(values.slice(2)).toEqual([null, 0, 0, null, 0, null, 0, null, null, 'No']);
    const [, line] = toCsv([unfiled], CSV_COLUMNS).split('\n');
    expect(line).not.toContain('—');
    expect(line.split(',')[2]).toBe('');
  });

  it('exports every saved field', () => {
    // id and medicationId are internal, medicationStrength is folded into
    // Medication, note has no box on the sheet, and lockedAt is read twice
    // (Confirmed and Locked At).
    expect(CSV_COLUMNS.length).toBe(Object.keys(filed).length - 4 + 1);
    expect(CSV_COLUMNS.map((column) => column.header)).not.toContain('Note');
  });
});
