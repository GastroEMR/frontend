import { describe, expect, it } from 'vitest';
import { msg } from '../../../lib/field-schemas';
import { appointmentSchema, EMPTY_APPOINTMENT_FORM, type AppointmentFormValues } from './appointment-schema';

const waitlist: AppointmentFormValues = {
  ...EMPTY_APPOINTMENT_FORM, toWaitlist: true, patient: 'p-1', appointmentType: 't-1', provider: 'pr-1', waitFrom: '2026-10-07', waitTo: '2026-10-14',
};
const errorsOf = (values: AppointmentFormValues) =>
  Object.fromEntries(appointmentSchema.safeParse(values).error?.issues.map((i) => [i.path.join('.'), i.message]) ?? []);

describe('appointmentSchema', () => {
  it('files a wait-list entry with an activity and a window', () => {
    expect(errorsOf(waitlist)).toEqual({});
  });

  it('asks a wait-list entry for its activity, inline', () => {
    expect(errorsOf({ ...waitlist, appointmentType: '' })).toEqual({ appointmentType: msg.select('Activity') });
  });

  it('asks a wait-list entry for its provider', () => {
    expect(errorsOf({ ...waitlist, provider: '' })).toEqual({ provider: msg.select('Provider') });
  });

  it('asks a procedure wait-list entry for its procedure types', () => {
    expect(errorsOf({ ...waitlist, careType: 'procedure', appointmentType: '' })).toEqual({ procedureTypes: msg.selectOne });
  });

  it('still asks a booking for its activity', () => {
    expect(errorsOf({ ...EMPTY_APPOINTMENT_FORM, patient: 'p-1' })).toMatchObject({ appointmentType: msg.select('Activity') });
  });

  it('checks a telehealth meeting link is a full https address', () => {
    const video = { ...waitlist, toWaitlist: false, date: '2026-10-07', slot: '09:00', visitMode: 'telehealth' as const };
    expect(errorsOf({ ...video, meetingLink: 'https://meet.example.com/abc' })).toEqual({});
    expect(errorsOf({ ...video, meetingLink: 'http://meet.example.com/abc' })).toEqual({ meetingLink: msg.invalid('Meeting Link') });
    expect(errorsOf({ ...video, meetingLink: 'meet.example.com' })).toEqual({ meetingLink: msg.invalid('Meeting Link') });
    // A hidden field never blocks the save: in person, a procedure, or the wait list.
    expect(errorsOf({ ...video, visitMode: 'in_person', meetingLink: 'garbage' })).toEqual({});
    expect(errorsOf({ ...video, careType: 'procedure', procedureTypes: ['t-1'], meetingLink: 'garbage' })).toEqual({});
    expect(errorsOf({ ...video, toWaitlist: true, meetingLink: 'garbage' })).toEqual({});
  });
});
