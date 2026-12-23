import { describe, expect, it } from 'vitest';
import type { PatientVital } from '../../../sdk/schemas';
import { visitVitalsGrid } from './note-values';

describe('visitVitalsGrid', () => {
  it('numbers the sets Vital 1..N and prints only the columns some set took', () => {
    const first = { blood_pressure: '120/80', pulse: 72, temperature: null } as unknown as PatientVital;
    const second = { blood_pressure: '', pulse: null, temperature: '98.6' } as unknown as PatientVital;
    expect(visitVitalsGrid([first, second])).toEqual({
      columns: ['Vital', 'BP', 'Pulse', 'Temp'],
      rows: [['Vital 1', '120/80', '72', ''], ['Vital 2', '', '', '98.6']],
    });
  });
});
