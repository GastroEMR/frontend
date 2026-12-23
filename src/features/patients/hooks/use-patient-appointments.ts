import { keepPreviousData } from '@tanstack/react-query';
import { DATE_FORMAT, TIME_FORMAT } from '../../../lib/formatters';
import { detectTimezone } from '../../../lib/timezones';
import { clinicTime } from '../../schedule';
import { useSchedulingAppointmentsList } from '../../../sdk/scheduling-appointments';
import type { SchedulingAppointmentsListParams } from '../../../sdk/schemas';
import type { AppointmentsTab } from '../constants/patient-chart-constants';
import type { PageParams } from './use-chart-page';

/**
 * One page of a patient's appointments: upcoming soonest first, past latest first.
 * The API's `when` splits them: past = ended, or completed / cancelled /
 * no-show; upcoming = the rest, an in-progress visit included.
 */
export function usePatientAppointments(
  patientUuid: string,
  when: AppointmentsTab,
  page: PageParams,
  /** Overrides for one caller, e.g. the face sheet's soonest-first, no-cancelled glance. */
  extra: SchedulingAppointmentsListParams = {},
) {
  const query = useSchedulingAppointmentsList(
    // Upcoming soonest first, past latest first (KAN-1930).
    { patient: patientUuid, timezone: detectTimezone(), ordering: when === 'upcoming' ? 'start_datetime' : '-start_datetime', when, ...page, ...extra },
    { query: { enabled: !!patientUuid, placeholderData: keepPreviousData } },
  );
  return {
    rows: query.data?.data.results ?? [],
    count: query.data?.data.count ?? 0,
    isLoading: query.isLoading,
  };
}

/**
 * The patient's appointments as select items, latest first: "09-28-2026
 * 10:30 AM - In Exam", in the clinic's zone.
 *
 * ponytail: first 50 only — an order tied to an older appointment shows the
 * field blank; page it if charts get that long.
 */
export function usePatientAppointmentOptions(patientUuid: string) {
  const query = useSchedulingAppointmentsList(
    { patient: patientUuid, timezone: detectTimezone(), ordering: '-start_datetime', page_size: 50 },
    { query: { enabled: !!patientUuid } },
  );
  return (query.data?.data.results ?? []).map((a) => ({
    value: a.uuid,
    label: `${clinicTime(a.start_datetime, a.timezone).format(`${DATE_FORMAT} ${TIME_FORMAT}`)} - ${a.status.name}`,
  }));
}
