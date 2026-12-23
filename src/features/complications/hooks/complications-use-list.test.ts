import { describe, expect, it } from 'vitest';
import { activeComplicationFilterCount, EMPTY_COMPLICATION_FILTERS } from '../constants/complications-constants';
import { emptyComplicationForm } from '../components/complication-form-schema';
import { complicationListParams, toApiComplication, toEncounterComplication } from './complications-use-list';

describe('complicationListParams', () => {
  it('sends only what is set and csv-joins the types', () => {
    const params = complicationListParams(EMPTY_COMPLICATION_FILTERS);
    expect(Object.values(params).every((v) => v === undefined)).toBe(true);
    expect(complicationListParams({ from: '2026-09-01', to: '', types: ['bleeding', 'infection'], physicians: ['p-1', 'p-2'] })).toEqual({
      date_from: '2026-09-01',
      date_to: undefined,
      complication_type: 'bleeding,infection',
      physician: 'p-1,p-2',
    });
  });

  it('counts each set date, each type and each physician as one active filter', () => {
    expect(activeComplicationFilterCount(EMPTY_COMPLICATION_FILTERS)).toBe(0);
    expect(activeComplicationFilterCount({ from: '2026-09-01', to: '2026-09-30', types: ['bleeding'], physicians: ['p-1'] })).toBe(4);
  });
});

describe('toApiComplication', () => {
  it('trims the free text and sends a blank severity as empty', () => {
    expect(
      toApiComplication({
        ...emptyComplicationForm(),
        procedure: '  Colonoscopy  ',
        complicationType: 'perforation',
        occurredOn: '2026-09-21',
        notes: ' Clipped. ',
      }),
    ).toEqual({
      procedure_name: 'Colonoscopy',
      complication_type: 'perforation',
      other_type: '',
      severity: '',
      occurred_on: '2026-09-21',
      notes: 'Clipped.',
    });
  });

  it('sends the Other detail only under Other', () => {
    const values = { ...emptyComplicationForm(), procedure: 'EGD', occurredOn: '2026-09-21', otherType: '  Post-ERCP pancreatitis  ' };
    expect(toApiComplication({ ...values, complicationType: 'other' }).other_type).toBe('Post-ERCP pancreatitis');
    // Typed, then the user picked a named type instead — it must not ride along.
    expect(toApiComplication({ ...values, complicationType: 'bleeding' }).other_type).toBe('');
  });
});

describe('toEncounterComplication', () => {
  it('sends the encounter log its labels, not the tracker enum', () => {
    const values = { ...emptyComplicationForm(), encounter: 'e-1', complicationType: 'hospital_admission', otherType: 'stale', severity: 'mild', notes: '  Admitted overnight. ' };
    expect(toEncounterComplication(values, 'JV')).toEqual({
      type: 'Hospital Admission', type_other: '', severity: 'Mild', occurred_on: values.occurredOn, notes: 'Admitted overnight.', initials: 'JV',
    });
    expect(toEncounterComplication({ ...values, complicationType: 'other', otherType: ' Ileus ', severity: '' }, 'JV')).toMatchObject({ type: 'Other', type_other: 'Ileus', severity: '' });
  });
});
