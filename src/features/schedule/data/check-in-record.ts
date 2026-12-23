import type { AppointmentCheckIn, AppointmentDetail } from '../../../sdk/schemas';
import { DATETIME_FORMAT, formatDateTime, formatPhone } from '../../../lib/formatters';
import { ARRIVAL_MODES, DISCHARGE_ARRANGEMENTS, labelOf } from '../constants/check-in';
import { clinicTime } from './clinic-time';

/** "09-23-2026 10:05 AM" — how a signed mark is captioned, in the portal's one format. */
export const signedAtLabel = (iso: string) => formatDateTime(iso);

const DASH = '—';
const yesNo = (v?: string) => (v === 'yes' ? 'Yes' : v === 'no' ? 'No' : DASH);

function directivesLabel(c: AppointmentCheckIn): string {
  if (c.has_directives === 'yes') return `Has directives · on file: ${yesNo(c.directives_on_file)}`;
  if (c.has_directives === 'no') {
    if (c.directives_offered === 'yes') return `None · information offered, ${c.directives_outcome || 'no response'}`;
    return c.directives_offered === 'no' ? 'None · information not offered' : 'None';
  }
  return DASH;
}

/** The check-in as label/value rows — the modal's summary and the printed record's head. */
export function checkInSummary(appointment: AppointmentDetail, checkIn: AppointmentCheckIn): [string, string][] {
  const start = clinicTime(appointment.start_datetime, appointment.timezone);
  const discharge = labelOf(DISCHARGE_ARRANGEMENTS, checkIn.discharge_arrangement ?? '');
  const privacy = checkIn.consents.find((c) => c.document === 'privacy');
  return [
    ['Patient', `${appointment.patient.name} · #${appointment.patient.mrn}`],
    ['Appointment', `${appointment.appointment_type?.name ?? 'Procedure'} · ${start.format(DATETIME_FORMAT)} · ${appointment.provider.name}`],
    ['Location', [appointment.location?.name, appointment.room_number && `Room ${appointment.room_number}`].filter(Boolean).join(' · ') || DASH],
    ['Checked in', checkIn.completed_at ? signedAtLabel(checkIn.completed_at) : DASH],
    ['Consents signed', checkIn.consents.length
      ? checkIn.consents.map((c) => `${checkIn.documents.find((d) => d.code === c.document)?.title ?? c.document}${c.signed_via === 'kiosk' ? ' (kiosk)' : ''}`).join(', ')
      : 'None'],
    ['Privacy notice', privacy ? `Acknowledged · signed ${signedAtLabel(privacy.signed_at)}` : DASH],
    ['Advance directives', directivesLabel(checkIn)],
    ['Arrival', labelOf(ARRIVAL_MODES, checkIn.arrival_mode ?? '') || DASH],
    ['Discharge', discharge ? [discharge, checkIn.driver_name, checkIn.driver_phone && formatPhone(checkIn.driver_phone)].filter(Boolean).join(' · ') : DASH],
    ['Notes', checkIn.notes || DASH],
  ];
}
