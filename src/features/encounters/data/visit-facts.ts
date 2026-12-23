import type { AppointmentDetail, PatientDetail, TriageMedication } from '../../../sdk/schemas';
import { clinicTime } from '../../schedule/data/clinic-time';
import type { VisitNoteFacts } from '../constants/visit-note-templates';
import { itemLine, medicationItems } from './clinical-rail-sections';

const SEX: Record<string, string> = { FEMALE: 'Female', MALE: 'Male', INTERSEX: 'Intersex', UNKNOWN: 'Unknown' };

/**
 * What a template's header rows hold, by catalog key, in each row's stored
 * shape: a `date` row is ISO `YYYY-MM-DD` (the control formats it and adds the
 * age), a `choice` row is the option's label, a lookup row is a name per line.
 *
 * These are the rows the server fills: the visit's own date, the patient the
 * chart already knows, the clinician the booking names. The note shows them
 * where the template puts them and the clinician may correct them.
 */
export function visitFacts(appointment: AppointmentDetail, patient: PatientDetail | null): VisitNoteFacts {
  const dob = patient?.dob ?? appointment.patient.dob;
  return {
    'service-date': clinicTime(appointment.start_datetime, appointment.timezone).format('YYYY-MM-DD'),
    'patient-name': patient ? `${patient.first_name} ${patient.last_name}`.trim() : appointment.patient.name,
    'patient-record-number': patient?.mrn ?? appointment.patient.mrn,
    'patient-gender': SEX[patient?.birth_sex ?? ''] ?? patient?.birth_sex ?? '',
    'patient-date-of-birth': dob ?? '',
    providers: appointment.provider.name,
  };
}

/**
 * What a new note's questions open with, by catalog key (KAN-1910 / KAN-1911): the booking's reason and
 * indications, and the medications triage recorded — one per line, as the fields store them.
 */
export const visitSeeds = (appointment: AppointmentDetail, medications: readonly TriageMedication[]): VisitNoteFacts => ({
  'chief-complaint': appointment.reason,
  'impressions-diagnoses': appointment.indications.map((code) => `${code.code} - ${code.description}`).join('\n'),
  // Worded as the rail's Copy words them, so copying them again adds nothing.
  'medications-current': medicationItems([...medications]).map(itemLine).join('\n'),
});
