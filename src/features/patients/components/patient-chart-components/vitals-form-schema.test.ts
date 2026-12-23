import { describe, expect, it } from 'vitest';
import { bmiFrom, emptyVitalsValues, fromVitalRow, hasAnyVital, toVitalBody, vitalsFormSchema } from './vitals-form-schema';
import { toVitalRow } from '../../hooks/use-patient-vitals';
import { msg } from '../../../../lib/field-schemas';
import type { PatientVital } from '../../../../sdk/schemas';

/** `{ field: message }` for every failed field, `{}` when the values pass. */
const errors = (over: Partial<ReturnType<typeof emptyVitalsValues>>) => {
  const result = vitalsFormSchema.safeParse({ ...emptyVitalsValues(), ...over });
  return result.success ? {} : Object.fromEntries(result.error.issues.map((issue) => [String(issue.path[0]), issue.message]));
};

describe('vitalsFormSchema', () => {
  it('only requires the date', () => {
    expect(errors({ recordedOn: '' })).toEqual({ recordedOn: msg.required('Date') });
  });

  it('holds height, weight and blood pressure to clinical limits (KAN-1737)', () => {
    expect(errors({ height: '8', weight: '0.5', bloodPressure: '20/10' })).toEqual({});
    expect(errors({ height: '108', weight: '1500', bloodPressure: '300/200' })).toEqual({});
    expect(errors({ height: '7.9', weight: '0', bloodPressure: 'high' })).toEqual({
      height: msg.between('Height', 8, 108),
      weight: msg.between('Weight', 0.5, 1500),
      bloodPressure: msg.invalid('Blood Pressure'),
    });
    expect(errors({ height: '108.1', weight: '1500.1' })).toEqual({
      height: msg.between('Height', 8, 108),
      weight: msg.between('Weight', 0.5, 1500),
    });
    expect(errors({ bloodPressure: '120/80.5' })).toEqual({ bloodPressure: msg.invalid('Blood Pressure') });
    expect(errors({ bloodPressure: '-120/80' })).toEqual({ bloodPressure: msg.invalid('Blood Pressure') });
    expect(errors({ bloodPressure: '301/80' })).toEqual({ bloodPressure: msg.between('Systolic', 20, 300) });
    expect(errors({ bloodPressure: '120/201' })).toEqual({ bloodPressure: msg.between('Diastolic', 10, 200) });
  });

  it('holds temperature and respiratory rate to the triage limits, and saves them with their notes', () => {
    expect(errors({ temperature: '90', respiratoryRate: '60' })).toEqual({});
    expect(errors({ temperature: '110.1', respiratoryRate: '3' })).toEqual({
      temperature: msg.between('Temperature', 90, 110),
      respiratoryRate: msg.between('Respiratory Rate', 4, 60),
    });
    const values = { ...emptyVitalsValues(), temperature: '98.64', respiratoryRate: '16', temperatureNote: ' oral ', respiratoryRateNote: 'at rest' };
    expect(hasAnyVital({ ...emptyVitalsValues(), temperature: '98.6' })).toBe(true);
    expect(toVitalBody(values)).toMatchObject({ temperature: '98.6', respiratory_rate: 16, temperature_note: 'oral', respiratory_rate_note: 'at rest' });
  });

  it('keeps the pain score between 0 and 10', () => {
    expect(errors({ pain: '11' })).toEqual({ pain: msg.between('Pain Score', 0, 10) });
    expect(errors({ pain: '0' })).toEqual({});
    expect(errors({ pain: '10' })).toEqual({});
  });
});

describe('hasAnyVital', () => {
  it('refuses a set holding only the date and notes (KAN-2068)', () => {
    expect(hasAnyVital({ ...emptyVitalsValues(), pulseNote: 'rest', height: ' ' })).toBe(false);
    expect(hasAnyVital({ ...emptyVitalsValues(), pain: '0' })).toBe(true);
    expect(hasAnyVital({ ...emptyVitalsValues(), bloodPressure: '118/76' })).toBe(true);
  });
});

describe('bmiFrom', () => {
  it('applies 703 × lb / in² to one decimal', () => {
    expect(bmiFrom('68', '175')).toBe('26.6');
    expect(bmiFrom(' 70.5 ', '160.2')).toBe('22.7');
  });

  it('is blank until both values are valid', () => {
    expect(bmiFrom('', '175')).toBe('');
    expect(bmiFrom('68', '')).toBe('');
    expect(bmiFrom('0', '175')).toBe('');
    expect(bmiFrom('tall', '175')).toBe('');
    expect(bmiFrom('68.25', '175')).toBe('26.4');
    // Out-of-range input shows no BMI rather than a nonsense one (KAN-1737).
    expect(bmiFrom('5', '2000')).toBe('');
  });
});

describe('toVitalBody / fromVitalRow', () => {
  it('sends blanks as null, trims notes, and round-trips a row', () => {
    const body = toVitalBody({ ...emptyVitalsValues(), recordedOn: '2026-09-01', height: '68', pain: '0', pulseNote: ' rest ' });
    expect(body.recorded_on).toBe('2026-09-01');
    expect(body.recorded_time).toBeNull();
    expect(body.height_in).toBe('68');
    expect(body.weight_lb).toBeNull();
    expect(body.pain_score).toBe(0);
    expect(body.pulse_note).toBe('rest');
    expect(toVitalBody({ ...emptyVitalsValues(), height: '68.25', bmi: '26.44' })).toMatchObject({ height_in: '68.3', bmi: '26.4' });

    const row = toVitalRow({
      uuid: 'v', created_by_name: '', created_at: '', updated_at: '',
      recorded_on: '2026-09-01', recorded_time: '09:05:00', height_in: '68.0', pulse: 70, blood_pressure: '118/76',
    } as PatientVital);
    const values = fromVitalRow(row);
    expect(values.height).toBe('68');
    expect(values.recordedTime).toBe('09:05');
    expect(values.pulse).toBe('70');
    expect(values.bloodPressure).toBe('118/76');
    // An unset measurement shows as BLANK in the row and comes back as an empty input.
    expect(values.weight).toBe('');
    expect(values.bmi).toBe('');
  });
});
