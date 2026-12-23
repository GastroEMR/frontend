import { useMemo } from 'react';
import { keepPreviousData } from '@tanstack/react-query';
import dayjs from '../../../lib/dayjs';
import { detectTimezone } from '../../../lib/timezones';
import { useSchedulingAppointmentsList } from '../../../sdk/scheduling-appointments';
import type { AppointmentList, AppointmentSystemCodeEnum } from '../../../sdk/schemas';
import type { DashboardAppointment, StatusTone } from '../types';

const TONE_BY_CODE: Record<AppointmentSystemCodeEnum, StatusTone> = {
  scheduled: 'info',
  confirmed: 'success',
  checked_in: 'brand',
  in_triage: 'warning',
  ready_encounter: 'info',
  in_progress: 'brand',
  completed: 'success',
  rescheduled: 'warning',
  reschedule_req: 'warning',
  cancelled: 'critical',
  no_show: 'critical',
};

const VOID_CODES = new Set<AppointmentSystemCodeEnum>(['cancelled', 'no_show']);

export const localMinutes = (iso: string) => {
  const d = dayjs(iso);
  return d.hour() * 60 + d.minute();
};

export function toDashboardAppointment(row: AppointmentList): DashboardAppointment {
  const code = row.status.system_code;
  return {
    id: row.uuid,
    date: dayjs(row.start_datetime).format('YYYY-MM-DD'),
    start: localMinutes(row.start_datetime),
    length: row.duration_minutes,
    mrn: row.patient.mrn,
    patient: row.patient.name,
    patientUuid: row.patient.uuid,
    reason: row.reason,
    status: { label: row.status.name, tone: TONE_BY_CODE[code] ?? 'info', isVoid: VOID_CODES.has(code) },
    businessUnit: row.location?.business_unit ?? '',
    provider: row.provider?.name ?? '',
    visitType: row.appointment_type?.name ?? '',
    location: row.location?.name ?? (row.visit_mode === 'telehealth' ? 'Telehealth' : ''),
  };
}

/**
 * One day's appointments in clinic order. `mine`: a provider's own bookings
 * (decided server-side). Without it, every one the
 * API lets this account see — the whole practice for an admin (KAN-1837); the
 * caller (`useDashboardDay`) decides, so a provider keeps their own day.
 */
export function useDashboardAppointments(day: string, enabled = true, mine = true) {
  const query = useSchedulingAppointmentsList(
    {
      date_from: day,
      date_to: day,
      timezone: detectTimezone(),
      ...(mine ? { mine: true } : {}),
      ordering: 'start_datetime',
      // ponytail: page 1 only (the backend cap); paginate if a day ever exceeds 200
      page_size: 200,
    },
    { query: { enabled, placeholderData: keepPreviousData } },
  );

  const rows = useMemo(
    () => (query.data?.data.results ?? []).map(toDashboardAppointment),
    [query.data],
  );
  return { rows, isLoading: enabled && query.isLoading };
}
