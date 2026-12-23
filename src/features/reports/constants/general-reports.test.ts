import { describe, expect, it } from 'vitest';
import type { ActivityReportRow } from '../../../sdk/schemas';
import { APPOINTMENT_COUNT, NONE, PROCEDURE_PATIENT_COUNT, SERVICE_COUNT, countRows, valuesOf } from './general-reports';

const row = (over: Partial<ActivityReportRow> & { uuid: string }): ActivityReportRow => ({
  start_datetime: '2026-11-03T15:00:00Z', status_code: 'completed', rescheduled: false,
  provider_name: 'Dr A', location_name: '', business_unit: 'Clinic', service: 'Colonoscopy',
  patient: { uuid: 'p1', age: 50, gender: 'Female', race: 'White', ethnicity: '', zip: '58103-1234' },
  referring_providers: [], diagnoses: [], procedures: [], ...over,
});

const ROWS = [
  row({ uuid: 'v1', procedures: [{ code: '45380', description: 'Biopsy', units: '1.00' }, { code: '45385', description: 'Snare', units: '1.00' }] }),
  row({ uuid: 'v2', patient: { uuid: 'p2', age: null, gender: '', race: '', ethnicity: '', zip: '' } }),
  row({ uuid: 'v3', status_code: 'cancelled', rescheduled: true }),
  row({ uuid: 'v4', status_code: 'no_show' }),
];
const totals = (config: typeof SERVICE_COUNT) => config.measures.map((m) => m.count(config.items(ROWS)));

describe('General reports', () => {
  it('lists completed visits only', () => {
    expect(SERVICE_COUNT.items(ROWS).map(({ row }) => row.uuid)).toEqual(['v1', 'v2']);
  });

  it('lists each CPT line, and a visit with none under None', () => {
    const cpt = PROCEDURE_PATIENT_COUNT.dimensions.find((d) => d.key === 'cpt')!;
    expect(PROCEDURE_PATIENT_COUNT.items(ROWS).map((item) => valuesOf(cpt, item))).toEqual([['45380'], ['45385'], [NONE]]);
  });

  it('counts a moved-then-cancelled visit as both', () => {
    expect(totals(APPOINTMENT_COUNT)).toEqual([1, 1, 1]);
  });

  it('lists one row per item with every column, newest date first', () => {
    const rows = countRows(SERVICE_COUNT, SERVICE_COUNT.items([
      ...ROWS,
      row({ uuid: 'v5', start_datetime: '2026-11-04T15:00:00Z', service: 'Consult' }),
    ]));
    // Nothing to count, so two identical visits stay two rows.
    expect(rows.map((r) => r.cells)).toEqual([
      ['11-04-2026', 'Dr A', NONE, 'Consult'],
      ['11-03-2026', 'Dr A', NONE, 'Colonoscopy'],
      ['11-03-2026', 'Dr A', NONE, 'Colonoscopy'],
    ]);
    // Several ICD-10 codes share one cell: one visit is one row.
    const multi = countRows(PROCEDURE_PATIENT_COUNT, PROCEDURE_PATIENT_COUNT.items([row({
      uuid: 'v6', diagnoses: [{ code: 'K63.5', description: 'Polyp' }, { code: 'R10.9', description: 'Pain' }],
    })]));
    expect(multi).toHaveLength(1);
    // Two identical CPT lines stay two rows.
    const twice = row({ uuid: 'v7', procedures: [{ code: '45380', description: 'Biopsy', units: '1.00' }, { code: '45380', description: 'Biopsy', units: '1.00' }] });
    expect(countRows(PROCEDURE_PATIENT_COUNT, PROCEDURE_PATIENT_COUNT.items([twice]))).toHaveLength(2);
    expect(multi[0].cells[4]).toEqual('K63.5, R10.9');
  });

  it('groups the Appointment Count by one column', () => {
    const provider = APPOINTMENT_COUNT.dimensions.filter((d) => d.key === 'provider');
    expect(countRows(APPOINTMENT_COUNT, APPOINTMENT_COUNT.items(ROWS), provider).map((r) => [...r.cells, ...r.counts]))
      .toEqual([['Dr A', 1, 1, 1]]);
  });

  it('reads blanks as None and shows the exact age', () => {
    const location = SERVICE_COUNT.dimensions.find((d) => d.key === 'location')!;
    expect(valuesOf(location, { row: ROWS[0] })).toEqual([NONE]);
    const age = PROCEDURE_PATIENT_COUNT.dimensions.find((d) => d.key === 'age')!;
    expect([ROWS[0], ROWS[1]].map((r) => valuesOf(age, { row: r }))).toEqual([['50'], [NONE]]);
  });
});
