import { useMemo } from 'react';
import { keepPreviousData } from '@tanstack/react-query';
import { useSettingsAvailabilityProvidersList } from '../../../sdk/settings-availability';
import { useSettingsPracticeLocationsList } from '../../../sdk/settings-practice-locations';
import { useSettingsAvailabilityAppointmentTypesList } from '../../../sdk/settings-appointment-types';
import { useSettingsAvailabilityAppointmentStatusesList } from '../../../sdk/settings-appointment-statuses';
import { getSettingsMasterCodesListQueryKey, settingsMasterCodesList } from '../../../sdk/settings-master-codes';
import { usePagedList } from '../../../hooks/use-paged-list';
import { getPatientsListQueryKey, patientsList } from '../../../sdk/patients';
import {
  SettingsMasterCodesListCodeType,
  SettingsMasterCodesListStatus,
  type AppointmentStatus,
  type AppointmentType,
} from '../../../sdk/schemas';
import type { AutoCompleteOption } from '../../../components/common';
import { isForbidden } from '../../../api/error-message';
import type { SelectOption } from '../../../lib/select-options';

/**
 * Live option sets for the filter panel and the booking dialogs.
 *
 * Settings-sized lists: fetched at the maximum page size and cached, so the
 * filter panel and the dialogs share one fetch. `enabled` lets a dialog defer
 * the fetch until it is actually opened.
 */

const OPTIONS_PAGE_SIZE = 200;
const OPTIONS_STALE_TIME = 5 * 60 * 1000;
const optionsQuery = (enabled: boolean) => ({ query: { enabled, staleTime: OPTIONS_STALE_TIME } });

export interface OptionsResult {
  options: SelectOption[];
  loading: boolean;
  /** The server refused this lookup (403): show `LookupDeniedHint`, not an empty list. */
  denied?: boolean;
}

/**
 * Providers, from the availability summary. Filters show everyone; booking asks
 * the server for `active` (Users list's Active — not Inactive or a Pending
 * invite) or `bookable` (active with an availability block that has not ended).
 */
export function useProviderOptions(enabled = true, scope?: 'active' | 'bookable'): OptionsResult {
  const query = useSettingsAvailabilityProvidersList(
    {
      page_size: OPTIONS_PAGE_SIZE,
      ...(scope && { status: 'active' }),
      ...(scope === 'bookable' && { bookable: true }),
    },
    { query: { enabled, staleTime: OPTIONS_STALE_TIME, placeholderData: keepPreviousData } },
  );
  const data = query.data?.data;
  const options = useMemo(
    () => (data?.results ?? []).map((row) => ({ value: row.uuid, label: row.name })),
    [data],
  );
  return { options, loading: query.isPending, denied: isForbidden(query.error) };
}

/** `provider` narrows to where that provider works — their live availability's locations (KAN-2048). */
export function useLocationOptions(enabled = true, provider?: string): OptionsResult & { businessUnitOf: Record<string, string> } {
  const query = useSettingsPracticeLocationsList(
    { page_size: OPTIONS_PAGE_SIZE, ...(provider && { provider }) },
    optionsQuery(enabled),
  );
  const data = query.data?.data;
  const options = useMemo(
    () => (data?.results ?? []).map((row) => ({ value: row.uuid, label: row.name })),
    [data],
  );
  // ASC or Clinic, by location uuid: a booking's business unit follows from where it is.
  const businessUnitOf = useMemo(
    () => Object.fromEntries((data?.results ?? []).map((row) => [row.uuid, row.business_unit ?? ''])),
    [data],
  );
  return { options, loading: query.isPending, businessUnitOf };
}

export interface AppointmentTypeOptionsResult extends OptionsResult {
  /** The full rows, for colour and duration lookups. */
  byUuid: Record<string, AppointmentType>;
}

export function useAppointmentTypeOptions(enabled = true): AppointmentTypeOptionsResult {
  const query = useSettingsAvailabilityAppointmentTypesList({ page_size: OPTIONS_PAGE_SIZE }, optionsQuery(enabled));
  const data = query.data?.data;
  return useMemo(() => {
    const rows = (data?.results ?? []).filter((row) => row.is_active !== false);
    return {
      options: rows.map((row) => ({ value: row.uuid, label: row.name })),
      loading: query.isPending,
      byUuid: Object.fromEntries(rows.map((row) => [row.uuid, row])),
    };
  }, [data, query.isPending]);
}

export interface StatusOptionsResult extends OptionsResult {
  statuses: AppointmentStatus[];
  /** The oldest live status carrying a system code, e.g. `checked_in` — the one the API's `status_by_code` picks. */
  byCode: (code: string) => AppointmentStatus | undefined;
}

export function useStatusOptions(enabled = true): StatusOptionsResult {
  const query = useSettingsAvailabilityAppointmentStatusesList({ page_size: OPTIONS_PAGE_SIZE }, optionsQuery(enabled));
  const data = query.data?.data;
  return useMemo(() => {
    const statuses = data?.results ?? [];
    return {
      statuses,
      options: statuses.map((row) => ({ value: row.uuid, label: row.name })),
      loading: query.isPending,
      // The list is newest first, so the oldest match is the last one.
      byCode: (code: string) => statuses.findLast((row) => row.system_code === code),
    };
  }, [data, query.isPending]);
}

export interface PatientOption {
  key: string;
  value: string;
}

/**
 * Patient typeahead — name or MRN, server-side, first page only.
 *
 * `denied` when the role may not search patients: the field shows a hint
 * instead of "no results", and a patient pinned from elsewhere still books.
 */
export function usePatientSearch(term: string, enabled = true, activeOnly = false) {
  // Booking offers active charts only (KAN-1824); the API refuses the rest too.
  const params = { search: term.trim() || undefined, page_size: 10, ...(activeOnly && { status: 'ACTIVE' as const }) };
  // Paged: the list's scroll asks for the next ten, so every chart is reachable (KAN-1728).
  const page = usePagedList(getPatientsListQueryKey(params), patientsList, params, enabled);
  const options = useMemo<PatientOption[]>(
    () =>
      page.rows.map((row) => ({
        key: row.uuid,
        value: `${row.first_name} ${row.last_name} — MRN ${row.mrn}`,
      })),
    [page.rows],
  );
  return { options, loading: page.isFetching, loadMore: page.loadMore, denied: isForbidden(page.error) };
}

/** Codes per page of the ICD-10 typeahead; the next page loads as the list scrolls. */
const ICD_PAGE_SIZE = 10;

/**
 * ICD-10 typeahead for the Indication (ICD-10 Code) field — code + description,
 * server-side, ten at a time, favourites first: `loadMore` (the list's scroll) asks for the next ten.
 */
export function useIndicationSearch(term: string, enabled = true) {
  const params = {
    code_type: SettingsMasterCodesListCodeType.ICD,
    status: SettingsMasterCodesListStatus.NUMBER_1,
    ordering: '-is_favorite,code',
    page_size: ICD_PAGE_SIZE,
    ...(term.trim() ? { search: term.trim() } : {}),
  };
  const page = usePagedList(getSettingsMasterCodesListQueryKey(params), settingsMasterCodesList, params, enabled);
  const options = useMemo<AutoCompleteOption[]>(
    () => page.rows.map((row) => ({ key: row.uuid, value: `${row.code} — ${row.description}`, chip: row.code, favorite: row.is_favorite })),
    [page.rows],
  );
  return {
    options,
    loading: page.isFetching,
    loadMore: page.loadMore,
  };
}
