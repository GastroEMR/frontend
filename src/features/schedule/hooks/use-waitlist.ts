import { useState } from 'react';
import { keepPreviousData, useQueryClient } from '@tanstack/react-query';
import dayjs, { type Dayjs } from '../../../lib/dayjs';
import {
  useSchedulingWaitlistDestroy,
  useSchedulingWaitlistList,
  useSchedulingWaitlistMatchesList,
  useSchedulingWaitlistPartialUpdate,
} from '../../../sdk/scheduling-waitlist';
import type { PatchedWaitlistEntry } from '../../../sdk/schemas';
import { countPicked } from '../constants/filter-options';
import { invalidateScheduling } from '../data/scheduling-cache';
import type { BookingPrefill } from '../components/schedule-appointment-modal';
import type { AppointmentRow, WaitlistFilters, WaitlistRow } from '../types';

const DEFAULT_ROWS_PER_PAGE = 10;

/** Still waiting, but the window has closed (`available_to` is its last instant, UTC) — no slot can fit it now. */
export const isExpired = (row: Pick<WaitlistRow, 'status' | 'available_to'>) =>
  row.status === 'waiting' && dayjs(row.available_to).isBefore(dayjs());

/** A just-cancelled booking whose time is being offered on. */
export type FreedSlot = Pick<AppointmentRow, 'start_datetime' | 'provider' | 'location'>;

/** The booking form opened on a wait-list entry; a freed slot fills the provider / location the entry left open. */
export const waitlistPrefill = (entry: WaitlistRow, date: Dayjs, freed?: FreedSlot | null): BookingPrefill => ({
  date,
  patient: { key: entry.patient.uuid, value: `${entry.patient.name} — MRN ${entry.patient.mrn}` },
  appointmentType: entry.appointment_type.uuid,
  provider: entry.provider?.uuid ?? freed?.provider?.uuid,
  location: entry.location?.uuid ?? freed?.location?.uuid,
  reason: entry.note,
  waitlistEntry: entry.uuid,
});

/** Priority first, then longest waiting — the order the desk works the queue in. */
const RANK: Record<string, number> = { urgent: 0, soon: 1, routine: 2 };
export const byPriorityThenWait = (a: WaitlistRow, b: WaitlistRow) =>
  (RANK[a.priority ?? 'routine'] ?? 2) - (RANK[b.priority ?? 'routine'] ?? 2) || a.created_at.localeCompare(b.created_at);

/** The Wait List tab: the waiting requests, searchable, with edit and remove. */
export function useWaitlist(searchTerm: string) {
  const queryClient = useQueryClient();
  const [filters, setFilters] = useState<WaitlistFilters>({ providers: [], locations: [], appointmentTypes: [], priorities: [] });
  const [rowsPerPage, setRowsPerPage] = useState(DEFAULT_ROWS_PER_PAGE);
  // A new search, filter or page size starts again from the first page.
  const signature = JSON.stringify({ searchTerm, filters, rowsPerPage });
  const [pageAnchor, setPageAnchor] = useState({ signature, index: 0 });
  const page = pageAnchor.signature === signature ? pageAnchor.index : 0;

  const query = useSchedulingWaitlistList(
    {
      page: page + 1, page_size: rowsPerPage,
      ...(searchTerm ? { search: searchTerm } : {}),
      // Comma-separated: the endpoint reads each as "any of".
      ...(filters.providers.length ? { provider: filters.providers.join(',') } : {}),
      ...(filters.locations.length ? { location: filters.locations.join(',') } : {}),
      ...(filters.appointmentTypes.length ? { appointment_type: filters.appointmentTypes.join(',') } : {}),
      ...(filters.priorities.length ? { priority: filters.priorities.join(',') } : {}),
      // Entries whose availability window overlaps the picked days.
      ...(filters.from ? { date_from: filters.from } : {}),
      ...(filters.to ? { date_to: filters.to } : {}),
    },
    { query: { placeholderData: keepPreviousData } },
  );
  const rows = ((query.data?.data.results ?? []) as unknown as WaitlistRow[]).slice().sort(byPriorityThenWait);
  const totalRows = query.data?.data.count ?? 0;

  const refresh = () => void invalidateScheduling(queryClient);
  const patch = useSchedulingWaitlistPartialUpdate({ mutation: { onSuccess: refresh } });
  const destroy = useSchedulingWaitlistDestroy({ mutation: { onSuccess: refresh } });

  return {
    filters,
    setFilters,
    activeFilterCount: countPicked(filters),
    rows,
    totalRows,
    isLoading: query.isPending,
    error: query.error,
    page,
    rowsPerPage,
    totalPages: Math.ceil(totalRows / rowsPerPage),
    handlePageChange: (_event: unknown, next: number) => setPageAnchor({ signature, index: next }),
    handleRowsPerPageChange: setRowsPerPage,
    update: (uuid: string, data: PatchedWaitlistEntry) => patch.mutateAsync({ uuid, data }),
    remove: (uuid: string) => destroy.mutateAsync({ uuid }),
    isSaving: patch.isPending || destroy.isPending,
  };
}

/** Waiting patients who could take `date` — the "offer this slot" list. */
export function useWaitlistMatches(date: string | null, providerUuids: string[]) {
  const query = useSchedulingWaitlistMatchesList(
    {
      date: date ?? '',
      // The endpoint takes one provider; with several picked the desk sees everyone.
      ...(providerUuids.length === 1 ? { provider: providerUuids[0] } : {}),
      page_size: 100,
    },
    { query: { enabled: Boolean(date) } },
  );
  return {
    rows: (query.data?.data.results ?? []) as unknown as WaitlistRow[],
    isLoading: Boolean(date) && query.isPending,
    error: query.error,
  };
}
