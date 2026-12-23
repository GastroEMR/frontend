import { useState } from 'react';
import type { ChangeEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { keepPreviousData } from '@tanstack/react-query';
import dayjs from '../../../lib/dayjs';
import { usePatientsList } from '../../../sdk/patients';
import type { PatientList as ApiPatient } from '../../../sdk/schemas';
import { useDebouncedValue } from '../../../hooks/use-debounced-value';
import { COVERAGE_STATUS_PARAM, PORTAL_STATUS_PARAM, portalAccessFromApi } from '../constants/patient-directory-constants';
import type {
  Patient,
  PatientFilters,
  PatientSortKey,
  PatientSortState,
  PatientStatus,
  SortDirection,
} from '../types';

/** Rows per page a list opens on — matches the settings tables. */
export const DEFAULT_ROWS_PER_PAGE = 10;

export const EMPTY_PATIENT_FILTERS: PatientFilters = {
  statuses: [],
  insurance: [],
  payers: [],
  coverage: [],
  portal: [],
  lastAppointmentFrom: '',
  lastAppointmentTo: '',
  name: '',
  mrn: '',
  dob: '',
};

/** Carriers only narrow the list while Insured is the one insurance box ticked. */
const onlyInsured = (filters: PatientFilters) =>
  filters.insurance.length === 1 && filters.insurance[0] === 'Insured';

export const fullName = (patient: Patient) => `${patient.firstName} ${patient.lastName}`;

/** How many filters the panel button's badge should report. */
export function activeFilterCount(filters: PatientFilters): number {
  return (
    filters.statuses.length +
    filters.insurance.length +
    (onlyInsured(filters) ? filters.payers.length : 0) +
    filters.coverage.length +
    filters.portal.length +
    (filters.lastAppointmentFrom || filters.lastAppointmentTo ? 1 : 0) +
    (filters.name.trim() ? 1 : 0) +
    (filters.mrn.trim() ? 1 : 0) +
    (filters.dob ? 1 : 0)
  );
}

/** unsorted -> asc -> desc -> unsorted; a new column starts at asc. Generic
 * over the key, so every table in this feature cycles the same way. */
export function toggleSort<K extends string>(
  current: { key: K; direction: SortDirection } | null,
  key: K,
): { key: K; direction: SortDirection } | null {
  if (current?.key !== key) return { key, direction: 'asc' };
  if (current.direction === 'asc') return { key, direction: 'desc' };
  return null;
}

/** Frontend sort key -> the API's `ordering` field name. */
const ORDERING_FOR: Record<PatientSortKey, string> = {
  mrn: 'mrn',
  name: 'user__first_name',
  dob: 'date_of_birth',
  phone: 'mobile_phone',
  lastAppointment: 'last_appointment',
  insurance: 'has_insurance',
  status: 'status',
};

/** 'Female' -> 'F': the name cell shows the initial, as the directory design does. */
export const sexInitial = (label: string | null | undefined) =>
  (label ?? '').trim().charAt(0).toUpperCase();

/** API row -> the feature's own shape. `id` carries the API's uuid. */
export function fromApi(row: ApiPatient): Patient {
  return {
    id: row.uuid,
    mrn: row.mrn,
    firstName: row.first_name,
    lastName: row.last_name,
    avatarUrl: row.avatar_url ?? '',
    sex: sexInitial(row.birth_sex),
    dob: row.dob, // stays ISO; formatDate does the display
    phone: row.mobile_phone ?? '',
    lastAppointment: row.last_appointment ?? null, // latest completed appointment
    hasInsurance: row.has_insurance ?? false,
    // KAN-2560: '-' until an appointment is completed; then its billed payer. Self Pay follows the
    // flag the Insurance filter reads (KAN-2503).
    insurance: !row.last_appointment
      ? '-'
      : row.primary_payer_name || (row.coverage_status === 'self_pay' ? 'Self Pay' : '-'),
    coverageStatus: row.coverage_status ?? '',
    status: row.status as PatientStatus,
    invitePending: row.portal_invite_pending,
    portal: portalAccessFromApi(row.portal_status),
  };
}

/**
 * Everything the Patients directory needs behind one hook, server-driven:
 * search, filters, sort and paging map onto `GET /api/patients/` query params
 * (same pattern as `use-leads-table`), so nothing is filtered or sliced here.
 */
export function usePatientsTable() {
  // KAN-1836: `?uuid=a&uuid=b` (the dashboard's Today's Patients tile) narrows the list to those charts,
  // on top of whatever the panel filters; clearing it drops the params so Back does not restore it.
  const [searchParams, setSearchParams] = useSearchParams();
  const pinned = searchParams.getAll('uuid').filter(Boolean);
  const clearPinned = () => setSearchParams((params) => { params.delete('uuid'); return params; }, { replace: true });
  const [search, setSearch] = useState('');
  const query = useDebouncedValue(search.trim(), 250);
  const [filters, setFilters] = useState<PatientFilters>(EMPTY_PATIENT_FILTERS);
  const [sort, setSort] = useState<PatientSortState | null>(null);
  const [rowsPerPage, setRowsPerPage] = useState(DEFAULT_ROWS_PER_PAGE);

  // Page-anchor trick (see leads' use-leads-table): the page index is only
  // honoured while the filters that produced it stand.
  const filterSignature = JSON.stringify({ query, filters, sort, rowsPerPage, pinned });
  const [pageAnchor, setPageAnchor] = useState({ signature: filterSignature, index: 0 });
  const page = pageAnchor.signature === filterSignature ? pageAnchor.index : 0;

  const listQuery = usePatientsList(
    {
      page: page + 1, // the API paginates from 1; the paginator counts from 0
      page_size: rowsPerPage,
      ...(query ? { search: query } : {}),
      ...(pinned.length ? { uuid: pinned } : {}),
      ...(filters.statuses.length
        ? { status: filters.statuses.map((status) => status.toUpperCase()).join(',') }
        : {}),
      // Both boxes (or neither) mean no insurance filter at all.
      ...(filters.insurance.length === 1
        ? { has_insurance: filters.insurance[0] === 'Insured' }
        : {}),
      ...(onlyInsured(filters) && filters.payers.length ? { payer: filters.payers.join(',') } : {}),
      ...(filters.coverage.length
        ? { coverage_status: filters.coverage.map((option) => COVERAGE_STATUS_PARAM[option]).join(',') }
        : {}),
      ...(filters.portal.length
        ? { portal_status: filters.portal.map((option) => PORTAL_STATUS_PARAM[option]).join(',') }
        : {}),
      // The browser's own day bounds, as instants — the server compares, never converts.
      ...(filters.lastAppointmentFrom
        ? { last_appointment_from: dayjs(filters.lastAppointmentFrom).startOf('day').toISOString() }
        : {}),
      ...(filters.lastAppointmentTo
        ? { last_appointment_to: dayjs(filters.lastAppointmentTo).endOf('day').toISOString() }
        : {}),
      ...(filters.name.trim() ? { name: filters.name.trim() } : {}),
      ...(filters.mrn.trim() ? { mrn: filters.mrn.trim() } : {}),
      ...(filters.dob ? { dob: filters.dob } : {}), // already ISO — no conversion
      // Only when the user clicked a header: the API is newest-first by default.
      ...(sort
        ? { ordering: `${sort.direction === 'desc' ? '-' : ''}${ORDERING_FOR[sort.key]}` }
        : {}),
    },
    { query: { placeholderData: keepPreviousData } },
  );

  const pagedRows: Patient[] = (listQuery.data?.data.results ?? []).map(fromApi);
  const totalRows = listQuery.data?.data.count ?? 0;

  const handleToggleSort = (key: PatientSortKey) =>
    setSort((current) => toggleSort(current, key));

  const directionFor = (key: PatientSortKey): SortDirection | null =>
    sort?.key === key ? sort.direction : null;

  /** Matches `Paginator`'s `onPageChange` — it passes the event, we ignore it. */
  const handlePageChange = (_event: ChangeEvent<unknown> | null, next: number) =>
    setPageAnchor({ signature: filterSignature, index: next });

  return {
    /** The rows on screen — one server page, already adapted. */
    pagedRows,
    totalRows,
    /** True while search or the filter panel narrows the list. */
    isFiltered: query.length > 0 || activeFilterCount(filters) > 0 || pinned.length > 0,
    /** The charts the URL pinned the list to (the dashboard tile), and the way out of it. */
    pinned,
    clearPinned,
    isLoading: listQuery.isLoading,
    isError: listQuery.isError,
    page,
    rowsPerPage,
    totalPages: Math.ceil(totalRows / rowsPerPage),
    search,
    setSearch,
    filters,
    setFilters,
    directionFor,
    handleToggleSort,
    handlePageChange,
    handleRowsPerPageChange: setRowsPerPage,
  };
}
