import { useState } from 'react';
import { keepPreviousData, useQueryClient } from '@tanstack/react-query';
import { detectTimezone } from '../../../../lib/timezones';
import {
  getPatientPortalAppointmentsListQueryKey,
  usePatientPortalAppointmentsCancelCreate,
  usePatientPortalAppointmentsFilterOptionsRetrieve,
  usePatientPortalAppointmentsList,
  usePatientPortalAppointmentsRescheduleRequestCreate,
} from '../../../../sdk/patient-portal-appointments';
import { useActivePatientUuid } from '../../hooks/use-portal-charts';
import { toRescheduleRequest, type RescheduleRequestValues } from '../components/reschedule-request-schema';

// ponytail: upcoming is one page of 50, no pager — add one if a patient ever books more.
const UPCOMING_LIMIT = 50;

/** The Past list's filters; an empty value is "any". */
export interface PastFilters {
  search: string;
  /** Status ids (`past-statuses/`); none ticked is any status. */
  statuses: string[];
  /** Provider / appointment type uuids; none ticked is any (KAN-2054). */
  providers: string[];
  appointmentTypes: string[];
  dateFrom: string;
  dateTo: string;
}

export const NO_PAST_FILTERS: PastFilters = { search: '', statuses: [], providers: [], appointmentTypes: [], dateFrom: '', dateTo: '' };

/** What the Filters popover edits; the search box sits outside it. */
export type PastPanelFilters = Omit<PastFilters, 'search'>;

/** Count of applied filters, for the Filters button's badge (a date range counts once). */
export const pastFilterCount = (f: PastPanelFilters) =>
  f.statuses.length + f.providers.length + f.appointmentTypes.length + (f.dateFrom || f.dateTo ? 1 : 0);

/** The Filters panel's Provider and Appointment Type choices: only those the patient has a visit with. */
export function usePastFilterOptions() {
  const query = usePatientPortalAppointmentsFilterOptionsRetrieve();
  return {
    providers: query.data?.data.providers ?? [],
    appointmentTypes: query.data?.data.appointment_types ?? [],
  };
}

/**
 * The Appointment screen's data: upcoming visits (soonest first) and past
 * visits (latest first, paged, filtered on the server). The server does both
 * orders — no `ordering`. No identifier in any call; the record comes from the
 * session / switcher.
 */
export function usePortalAppointments(filters: PastFilters = NO_PAST_FILTERS) {
  const activeUuid = useActivePatientUuid();
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const { search, dateFrom, dateTo } = filters;
  const status = filters.statuses.join(',');
  const provider = filters.providers.join(',');
  const appointmentType = filters.appointmentTypes.join(',');
  // Snap back to page 1 when the record, filters or page size change (see use-portal-documents).
  const signature = `${activeUuid ?? ''}|${search}|${status}|${provider}|${appointmentType}|${dateFrom}|${dateTo}|${rowsPerPage}`;
  const [anchor, setAnchor] = useState({ signature, index: 0 });
  const page = anchor.signature === signature ? anchor.index : 0;

  const upcoming = usePatientPortalAppointmentsList({ when: 'upcoming', page_size: UPCOMING_LIMIT });
  const past = usePatientPortalAppointmentsList(
    {
      when: 'past', page: page + 1, page_size: rowsPerPage,
      ...(search ? { search } : {}),
      ...(status ? { status } : {}),
      ...(provider ? { provider } : {}),
      ...(appointmentType ? { appointment_type: appointmentType } : {}),
      ...(dateFrom ? { date_from: dateFrom } : {}),
      ...(dateTo ? { date_to: dateTo } : {}),
      // The range is in the days the Date column shows — the browser's zone, not the server's (KAN-2053).
      ...(dateFrom || dateTo ? { tz: detectTimezone() } : {}),
    },
    { query: { placeholderData: keepPreviousData } },
  );

  return {
    upcoming: upcoming.data?.data.results ?? [],
    upcomingLoading: upcoming.isLoading,
    upcomingError: upcoming.isError,
    past: past.data?.data.results ?? [],
    pastCount: past.data?.data.count ?? 0,
    pastLoading: past.isLoading,
    pastError: past.isError,
    page,
    rowsPerPage,
    goToPage: (index: number) => setAnchor({ signature, index }),
    setRowsPerPage,
  };
}

/** The dashboard card's read: the next few upcoming visits (soonest first) and how many there are. */
export function useUpcomingAppointments(limit = 2) {
  const query = usePatientPortalAppointmentsList({ when: 'upcoming', page_size: limit });
  return {
    appointments: query.data?.data.results ?? [],
    count: query.data?.data.count ?? 0,
    isLoading: query.isLoading,
    isError: query.isError,
  };
}

/** Refetch both lists after a change: the card's status moves, or the visit leaves Upcoming for Past (they share the key prefix). */
function useRefreshAppointments() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: getPatientPortalAppointmentsListQueryKey() });
}

/**
 * "Reschedule" on an upcoming card: the visit moves to Reschedule Requested,
 * carrying the days, daily window and time zone that suit the patient, and the
 * practice picks the time.
 */
export function useRequestReschedule() {
  const refresh = useRefreshAppointments();
  const mutation = usePatientPortalAppointmentsRescheduleRequestCreate();
  return {
    request: async (appointmentUuid: string, values: RescheduleRequestValues) => {
      await mutation.mutateAsync({ data: toRescheduleRequest(appointmentUuid, values) });
      await refresh();
    },
    isPending: mutation.isPending,
  };
}

/** "Cancel Appointment": `reason` is kept for staff; `acceptFee` is the patient agreeing to the late fee the card's policy says is due. */
export function useCancelAppointment() {
  const refresh = useRefreshAppointments();
  const mutation = usePatientPortalAppointmentsCancelCreate();
  return {
    /** Resolves with the unpaid Cancellation Fee invoice a late cancel raised (to take payment on), else null. */
    cancel: async (appointmentUuid: string, reason: string, acceptFee: boolean): Promise<string | null> => {
      const { data } = await mutation.mutateAsync({ data: { appointment: appointmentUuid, reason, accept_fee: acceptFee } });
      await refresh();
      return data.cancellation_invoice;
    },
    isPending: mutation.isPending,
  };
}
