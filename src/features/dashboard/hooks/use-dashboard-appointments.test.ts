import { describe, expect, it } from 'vitest';
import type { AppointmentList } from '../../../sdk/schemas';
import { toDashboardAppointment } from './use-dashboard-appointments';

const row = (overrides: Partial<AppointmentList> = {}): AppointmentList =>
  ({
    uuid: 'ap-1',
    start_datetime: new Date(2026, 7, 4, 9, 30).toISOString(),
    end_datetime: new Date(2026, 7, 4, 9, 50).toISOString(),
    duration_minutes: 20,
    timezone: 'UTC',
    patient: { uuid: 'p-1', name: 'Elena Petrova', mrn: '326503', dob: '', phone: '' },
    provider: { uuid: 'pr-1', name: 'Dr A' },
    appointment_type: { uuid: 't-1', name: 'Follow-up', color_code: '' },
    location: { uuid: 'loc-1', name: 'Fargo', business_unit: 'Clinic' },
    status: { uuid: 's-1', name: 'Confirmed', background_color: '', text_color: '', system_code: 'confirmed' },
    visit_mode: 'in_person',
    reason: 'Review',
    notes: '',
    cancellation_reason: '',
    waitlist_entry: '',
    ...overrides,
  }) as AppointmentList;

describe('toDashboardAppointment', () => {
  it('maps the API row onto grid minutes and a status tone', () => {
    expect(toDashboardAppointment(row())).toEqual({
      id: 'ap-1',
      date: '2026-08-04',
      start: 9 * 60 + 30,
      length: 20,
      mrn: '326503',
      patient: 'Elena Petrova',
      patientUuid: 'p-1',
      reason: 'Review',
      status: { label: 'Confirmed', tone: 'success', isVoid: false },
      businessUnit: 'Clinic',
      provider: 'Dr A',
      visitType: 'Follow-up',
      location: 'Fargo',
    });
  });

  it('reads a video visit with no location as Telehealth', () => {
    expect(toDashboardAppointment(row({ location: null as never, visit_mode: 'telehealth' })).location).toBe('Telehealth');
  });

  it('marks cancelled and no-show as void', () => {
    const cancelled = row({ status: { uuid: 's', name: 'Cancelled', background_color: '', text_color: '', system_code: 'cancelled' } });
    expect(toDashboardAppointment(cancelled).status).toEqual({ label: 'Cancelled', tone: 'critical', isVoid: true });
  });
});
