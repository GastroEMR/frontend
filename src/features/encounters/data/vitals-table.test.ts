import { describe, expect, it } from 'vitest';
import type { PatientVital } from '../../../sdk/schemas';
import { vitalsTableFromSets, vitalTableRow } from './clinical-rail-sections';

const set = (time: string, bp: string) => ({ recorded_time: time, blood_pressure: bp, pulse: 70, temperature: '36.8', respiratory_rate: 16 }) as PatientVital;

describe('vitalsTableFromSets', () => {
  it('a row per set as Vital 1..N, then rows typed by hand, never a set twice', () => {
    const first = set('08:00:00', '120/80');
    const second = set('09:00:00', '118/76');
    const typed = ['10:00', '130/85', '', '', '', '', 'after'];
    const stale = vitalTableRow(first, 'Vital 1');
    const pasted = vitalTableRow(second);
    const rows = vitalsTableFromSets([stale, pasted, typed, ['', '', '', '', '', '', '']], [first, second]);
    expect(rows.map((row) => row[6])).toEqual(['Vital 1', 'Vital 2', 'after']);
    expect(rows[1].slice(0, 2)).toEqual(['09:00', '118/76']);
  });
});
