import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { keepPreviousData } from '@tanstack/react-query';
import { detectTimezone } from '../../../lib/timezones';
import { useSchedulingEncountersList, useSchedulingEncountersSummaryRetrieve } from '../../../sdk/scheduling-triage';
import type { SortDirection } from '../../../components/common';
import { toggleSort } from '../../settings';
import { countPicked } from '../constants/filter-options';
import type { EncounterFilters } from '../types';

export type EncounterTab = 'unsigned' | 'signed';
/** The API's own `ordering` keys; unsorted falls back to its default, latest visit first. */
export type EncounterSortKey = 'patient' | 'start_datetime' | 'form_name' | 'updated_at' | 'provider';

const DEFAULT_PAGE_SIZE = 25;

/**
 * The Encounters worklist: every visit note and procedure encounter, the tab
 * narrowing it to what is still waiting for a signature or what has one.
 *
 * The footer's counts come from the summary endpoint rather than from the two
 * tabs' own responses — the open tab only ever counts itself, and a footer that
 * disagrees with the tab beside it is worse than no footer.
 */
export function useEncountersTable(search: string) {
  // In the URL (`?tab=signed`), so Back from a note lands on the tab it was opened from (KAN-1927).
  const [searchParams, setSearchParams] = useSearchParams();
  const tab: EncounterTab = searchParams.get('tab') === 'signed' ? 'signed' : 'unsigned';
  const setTab = (next: EncounterTab) => setSearchParams((p) => {
    if (next === 'signed') p.set('tab', next); else p.delete('tab');
    return p;
  }, { replace: true });
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE);
  const [filters, setFilters] = useState<EncounterFilters>({ providers: [], noteTypes: [] });
  const [sort, setSort] = useState<{ key: EncounterSortKey; direction: SortDirection } | null>(null);

  // The rail's picks narrow the list and the footer's counts alike.
  const narrowing = {
    ...(search ? { search } : {}),
    ...(filters.providers.length ? { provider: filters.providers } : {}),
    ...(filters.noteTypes.length ? { form_name: filters.noteTypes } : {}),
    // The visit's day, read in the viewer's zone.
    ...(filters.from || filters.to ? { timezone: detectTimezone() } : {}),
    ...(filters.from ? { date_from: filters.from } : {}),
    ...(filters.to ? { date_to: filters.to } : {}),
  };
  const params = {
    status: tab === 'signed' ? 'signed' : 'draft',
    page: page + 1,
    page_size: pageSize,
    ...(sort ? { ordering: `${sort.direction === 'desc' ? '-' : ''}${sort.key}` } : {}),
    ...narrowing,
  };
  const list = useSchedulingEncountersList(params, { query: { placeholderData: keepPreviousData } });
  const counts = useSchedulingEncountersSummaryRetrieve(narrowing);

  return {
    tab,
    setTab: (next: EncounterTab) => { setTab(next); setPage(0); },
    filters,
    setFilters: (next: EncounterFilters) => { setFilters(next); setPage(0); },
    activeFilterCount: countPicked(filters),
    directionFor: (key: EncounterSortKey) => (sort?.key === key ? sort.direction : null),
    toggleSort: (key: EncounterSortKey) => { setSort(toggleSort(sort, key)); setPage(0); },
    rows: list.data?.data.results ?? [],
    total: list.data?.data.count ?? 0,
    isLoading: list.isPending,
    errorMessage: list.isError ? 'Could not load the encounters.' : undefined,
    page,
    setPage,
    pageSize,
    setPageSize,
    unsigned: counts.data?.data.unsigned ?? 0,
    signed: counts.data?.data.signed ?? 0,
    countsLoading: counts.isLoading,
  };
}
