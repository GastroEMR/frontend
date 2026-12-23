import { describe, expect, it } from 'vitest';
import type { ClinicalMedication, PatientMedication } from '../../../sdk/schemas';
import { medicationParams, toActiveMedicationRow, toMedicationRow } from './use-patient-medications';

const api = (over: Partial<PatientMedication> = {}): PatientMedication => ({
  uuid: 'm-1', name: 'Flumazenil', dose: '0.2 mg', route: 'IV', category: '', is_reversal: true,
  given_on: '2026-10-05', given_at: '09:12:00', given_by: 'KB', encounter: 'e-1', encounter_status: 'open',
  procedure: 'Colonoscopy', location: 'Main Clinic',
  ...over,
});

const page = { page: 1, page_size: 10 };

describe('toMedicationRow', () => {
  it('maps the API row to camelCase and keeps a blank category blank', () => {
    expect(toMedicationRow(api())).toEqual({
      uuid: 'm-1', name: 'Flumazenil', dose: '0.2 mg', route: 'IV', category: '', isReversal: true,
      givenOn: '2026-10-05', givenAt: '09:12:00', givenBy: 'KB', procedure: 'Colonoscopy',
      location: 'Main Clinic', encounterStatus: 'open', isChartEntry: false, frequency: '', note: '',
    });
  });
});

describe('toActiveMedicationRow', () => {
  it('shows a current (triage) medication with its source, frequency and visit', () => {
    const current: ClinicalMedication = {
      key: 't-1', source: 'triage', phase: '', name: 'Rosuvastatin', dose: '1 capsule', frequency: 'Twice daily',
      route: '', time: '', lot: '', notes: '', visit_date: '2026-10-20T09:00:00Z', visit_type: 'Follow-up',
      appointment: 'a-1', recorded_by: 'Nurse Kim',
    };
    expect(toActiveMedicationRow(current)).toMatchObject({
      uuid: 't-1', name: 'Rosuvastatin', dose: '1 capsule', category: 'Current', procedure: 'Twice daily · Follow-up',
      givenOn: '2026-10-20T09:00:00Z', givenAt: '', givenBy: 'Nurse Kim',
    });
  });
});

describe('medicationParams', () => {
  it('reads Past as finished procedures and During Procedure as the ones still under way', () => {
    expect(medicationParams('past', '', page)).toEqual({ ...page, scope: 'past' });
    expect(medicationParams('procedure', '', page)).toEqual({ ...page, scope: 'active' });
  });

  it('adds search only when there is a term', () => {
    expect(medicationParams('procedure', 'fent', page)).toEqual({ ...page, scope: 'active', search: 'fent' });
  });
});
