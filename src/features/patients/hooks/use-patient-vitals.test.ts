import { describe, expect, it } from 'vitest';
import type { PatientVital } from '../../../sdk/schemas';
import { hasAnyNote, measure, toVitalRow } from './use-patient-vitals';

const api = (over: Partial<PatientVital> = {}): PatientVital =>
  ({
    uuid: 'v-1', created_by_name: 'Amara', created_at: '2026-09-01T10:00:00Z', updated_at: '2026-09-01T10:00:00Z',
    recorded_on: '2026-09-01', recorded_time: '14:25:00', height_in: '68.0', weight_lb: '175.5', bmi: '26.7',
    blood_pressure: '118/76', pulse: 72, pain_score: 0, pulse_note: 'resting',
    ...over,
  }) as PatientVital;

describe('measure', () => {
  it('drops a trailing .0, keeps real decimals, dashes blanks', () => {
    expect(measure('68.0', 'in')).toBe('68 in');
    expect(measure('175.5', 'lb')).toBe('175.5 lb');
    expect(measure(null)).toBe('—');
    expect(measure(0)).toBe('0');
  });
});

describe('toVitalRow', () => {
  it('formats every column and keeps a zero pain score visible', () => {
    const row = toVitalRow(api());
    expect(row.date).toBe('09-01-2026');
    expect(row.time).toBe('02:25 PM');
    expect(row.recordedTime).toBe('14:25');
    expect(row.height).toBe('68 in');
    expect(row.bmi).toBe('26.7');
    expect(row.pain).toBe('0');
    expect(row.notes.pulse).toBe('resting');
    expect(hasAnyNote(row)).toBe(true);
  });

  it('dashes what was not taken', () => {
    const row = toVitalRow(api({ recorded_time: null, height_in: null, blood_pressure: '', pain_score: null, pulse_note: '' }));
    expect(row.time).toBe('—');
    expect(row.height).toBe('—');
    expect(row.bloodPressure).toBe('—');
    expect(row.pain).toBe('—');
    expect(hasAnyNote(row)).toBe(false);
  });
});
