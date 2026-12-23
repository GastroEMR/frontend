import { describe, expect, it } from 'vitest';
import type { PatientList as ApiPatient } from '../../../sdk/schemas';
import { portalAccessFromApi } from '../constants/patient-directory-constants';
import {
  EMPTY_PATIENT_FILTERS,
  activeFilterCount,
  fromApi,
  toggleSort,
} from './use-patients-table';

const apiRow = (over: Partial<ApiPatient> = {}): ApiPatient => ({
  uuid: 'c0ffee00-0000-4000-8000-000000000001',
  mrn: '326486',
  first_name: 'Henna',
  last_name: 'West',
  email: 'henna@example.com',
  birth_sex: 'Female',
  dob: '1961-02-20',
  mobile_phone: '2025550188',
  status: 'Active',
  has_insurance: true,
  primary_payer_name: 'Aetna',
  last_appointment: null,
  portal_invite_pending: false,
  created_at: '2026-09-01T10:00:00Z',
  ...over,
});

const F = EMPTY_PATIENT_FILTERS;

describe('fromApi', () => {
  it('maps a row onto the feature shape, uuid as id', () => {
    const patient = fromApi(apiRow());
    expect(patient.id).toBe('c0ffee00-0000-4000-8000-000000000001');
    expect(patient.firstName).toBe('Henna');
    expect(patient.sex).toBe('F');
    expect(patient.hasInsurance).toBe(true);
    expect(patient.status).toBe('Active');
    expect(patient.lastAppointment).toBeNull();
  });

  it('carries the last completed appointment through', () => {
    expect(fromApi(apiRow({ last_appointment: '2026-09-28T14:00:00Z' })).lastAppointment).toBe('2026-09-28T14:00:00Z');
  });

  it('leaves dob as the raw ISO string', () => {
    expect(fromApi(apiRow()).dob).toBe('1961-02-20');
  });

  it('survives a chart with no phone or insurance flag', () => {
    const patient = fromApi(apiRow({ mobile_phone: undefined, has_insurance: undefined }));
    expect(patient.phone).toBe('');
    expect(patient.hasInsurance).toBe(false);
  });

  it('labels the Insurance cell: payer, Self Pay, or a dash (KAN-2503)', () => {
    const seen = { last_appointment: '2026-09-28T14:00:00Z' };
    expect(fromApi(apiRow(seen)).insurance).toBe('Aetna');
    expect(fromApi(apiRow({ ...seen, coverage_status: 'self_pay', primary_payer_name: '' })).insurance).toBe('Self Pay');
    expect(fromApi(apiRow({ ...seen, has_insurance: false })).insurance).toBe('Aetna'); // last visit billed to Aetna
    expect(fromApi(apiRow({ ...seen, primary_payer_name: '' })).insurance).toBe('-');
  });

  it('shows a dash until an appointment is completed, self-pay or not (KAN-2560)', () => {
    expect(fromApi(apiRow({ primary_payer_name: '' })).insurance).toBe('-');
    expect(fromApi(apiRow({ has_insurance: false, primary_payer_name: '' })).insurance).toBe('-');
  });

  it('drops the sex initial when birth sex is blank', () => {
    expect(fromApi(apiRow({ birth_sex: '' })).sex).toBe('');
  });

  it('carries the pending portal invite through', () => {
    expect(fromApi(apiRow({ portal_invite_pending: true })).invitePending).toBe(true);
  });
});

describe('portalAccessFromApi', () => {
  it('labels every portal_status and reads anything else as Not Invited', () => {
    expect(portalAccessFromApi('active')).toBe('Active');
    expect(portalAccessFromApi('invited')).toBe('Invited');
    expect(portalAccessFromApi('not_invited')).toBe('Not Invited');
    expect(portalAccessFromApi('no_email')).toBe('No Email');
    expect(portalAccessFromApi(undefined)).toBe('Not Invited');
  });
  it('fromApi carries the row\'s portal access', () => {
    expect(fromApi(apiRow({ portal_status: 'no_email' } as never)).portal).toBe('No Email');
  });
});

describe('toggleSort', () => {
  it('cycles unsorted -> asc -> desc -> unsorted', () => {
    const first = toggleSort(null, 'mrn');
    expect(first).toEqual({ key: 'mrn', direction: 'asc' });
    const second = toggleSort(first, 'mrn');
    expect(second).toEqual({ key: 'mrn', direction: 'desc' });
    expect(toggleSort(second, 'mrn')).toBeNull();
    expect(toggleSort(second, 'status')).toEqual({ key: 'status', direction: 'asc' });
  });
});

describe('activeFilterCount', () => {
  it('counts each selection and each filled field once', () => {
    expect(activeFilterCount(F)).toBe(0);
    expect(
      activeFilterCount({
        ...F,
        statuses: ['Active', 'Inactive'],
        insurance: ['Self-pay'],
        mrn: '3',
        dob: '1961-02-20',
      }),
    ).toBe(5);
    expect(activeFilterCount({ ...F, name: '   ' })).toBe(0);
    // KAN-1726: each portal box counts; the last-appointment range counts once.
    expect(activeFilterCount({ ...F, portal: ['Active', 'Not Invited'], lastAppointmentFrom: '2026-01-01', lastAppointmentTo: '2026-02-01' })).toBe(3);
    // Carriers only count while Insured is the one insurance box.
    expect(activeFilterCount({ ...F, insurance: ['Insured'], payers: ['a', 'b'], coverage: ['Active'] })).toBe(4);
    expect(activeFilterCount({ ...F, insurance: ['Insured', 'Self-pay'], payers: ['a'] })).toBe(2);
  });
});
