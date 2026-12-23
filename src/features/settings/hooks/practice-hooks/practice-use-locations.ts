import { useState } from 'react';
import type { ChangeEvent } from 'react';
import { keepPreviousData } from '@tanstack/react-query';
import {
  getSettingsPracticeLocationsListQueryKey,
  useSettingsPracticeLocationsCreate,
  useSettingsPracticeLocationsDestroy,
  useSettingsPracticeLocationsList,
  useSettingsPracticeLocationsPartialUpdate,
  useSettingsPracticeLocationsRetrieve,
} from '../../../../sdk/settings-practice-locations';
import type { Location as ApiLocation } from '../../../../sdk/schemas';
import {
  EMPTY_LOCATION_IDENTIFIERS,
  LOCATION_ROWS_PER_PAGE,
} from '../../constants/practice-constants/location-constants';

import { toggleSort } from '../master-hooks/master-use-table';
import { useInvalidatingMutation } from '../../../../hooks/use-invalidating-mutation';
import type {
  LocationBillingType,
  LocationConnectionMapping,
  LocationContactNumber,
  LocationCostCenter,
  LocationDftBillingType,
  LocationSortKey,
  LocationUser,
  PracticeLocation,
  RecordStatus,
  SortDirection,
  SortState,
} from '../../types';
import { toApiAddress } from '../../address-api';

/** The writable half of the API's record — what create and update accept. */
type ApiLocationBody = Omit<ApiLocation, 'uuid' | 'created_at' | 'updated_at'>;

/** What the location form hands back — everything except the generated id. */
export type PracticeLocationDraft = Omit<PracticeLocation, 'id'>;

/** Frontend sort keys -> the API's `ordering` field names. */
const API_ORDERING: Record<LocationSortKey, string> = {
  name: 'name',
  status: 'status',
};


/**
 * One API row -> the feature's own shape.
 *
 * The six repeating lists arrive as `unknown[]` — drf-spectacular has no item
 * schema for a `JSONField` — so each is asserted back to the row type the form
 * wrote. The shapes are pinned by the backend's own tests, which reject a row
 * with a missing or unexpected key.
 */
export const fromApiLocation = (row: ApiLocation): PracticeLocation => ({
  id: row.uuid,
  name: row.name,
  businessUnit: row.business_unit ?? '',
  color: row.color ?? '',
  description: row.description ?? '',
  status: (row.status ?? 'active') as RecordStatus,
  placeOfService: row.place_of_service ?? '',
  directAddress: row.direct_address ?? '',
  isOutsideLab: row.is_outside_lab ?? false,
  // Sent as a string so the decimal survives the wire; the form holds a number.
  taxRate: Number(row.tax_rate ?? 0),
  contactFirstName: row.contact_first_name ?? '',
  contactMiddleName: row.contact_middle_name ?? '',
  contactLastName: row.contact_last_name ?? '',
  address: {
    addressLine1: row.address?.address_line1 ?? '',
    addressLine2: row.address?.address_line2 ?? '',
    city: row.address?.city ?? '',
    state: row.address?.state ?? '',
    zip: row.address?.zip ?? '',
  },
  facilityName: row.facility_name ?? '',
  contactNumbers: (row.contact_numbers ?? []) as LocationContactNumber[],
  billingTypes: (row.billing_types ?? []) as LocationBillingType[],
  costCenters: (row.cost_centers ?? []) as LocationCostCenter[],
  users: (row.users ?? []) as LocationUser[],
  connectionMappings: (row.connection_mappings ?? []) as LocationConnectionMapping[],
  dftBillingTypes: (row.dft_billing_types ?? []) as LocationDftBillingType[],
  identifiers: { ...EMPTY_LOCATION_IDENTIFIERS, ...(row.identifiers ?? {}) },
});

/**
 * Form values -> the API body.
 *
 * `tax_rate` goes over as a string: it is a `DecimalField` server-side, and a
 * float would be the one field on this form that could arrive as 7.499999.
 */
export const toApiLocation = (draft: PracticeLocationDraft): ApiLocationBody => ({
  name: draft.name.trim(),
  /*
    The API types these three as enums. The form's options are built from the
    same vocabularies, so the cast is safe — and asserting against `ApiLocation`
    rather than importing three generated enum types means a value added on the
    backend needs no import change here.
  */
  business_unit: draft.businessUnit as ApiLocation['business_unit'],
  color: draft.color,
  description: draft.description.trim(),
  status: draft.status as ApiLocation['status'],
  place_of_service: draft.placeOfService as ApiLocation['place_of_service'],
  direct_address: draft.directAddress.trim(),
  is_outside_lab: draft.isOutsideLab,
  tax_rate: draft.taxRate.toFixed(2),
  contact_first_name: draft.contactFirstName.trim(),
  contact_middle_name: draft.contactMiddleName.trim(),
  contact_last_name: draft.contactLastName.trim(),
  address: toApiAddress(draft.address),
  facility_name: draft.facilityName.trim(),
  contact_numbers: draft.contactNumbers,
  billing_types: draft.billingTypes,
  cost_centers: draft.costCenters,
  users: draft.users,
  connection_mappings: draft.connectionMappings,
  dft_billing_types: draft.dftBillingTypes,
  /* Spread rather than passed straight through: the generated type is an index
   * signature, and an interface is not assignable to one. */
  identifiers: { ...draft.identifiers },
});

/** Every location write invalidates the same list. */
const useLocationMutation = <T,>(
  useGenerated: (options: { mutation: { onSuccess: () => void } }) => T,
) => useInvalidatingMutation(useGenerated, getSettingsPracticeLocationsListQueryKey());

/**
 * Owns the location list, its paging, and the mutations the list and form share.
 *
 * Server-backed: search, ordering and paging are the API's, so the totals under
 * the table are real rather than the size of whatever happens to be loaded. The
 * table takes `rows` as a prop and did not change when this moved off the mock
 * array.
 */
export type LocationStatusFilter = 'all' | 'active' | 'inactive';

export function usePracticeLocations(query = '', statusFilter: LocationStatusFilter = 'all') {
  const [sort, setSort] = useState<SortState<LocationSortKey> | null>(null);
  const [rowsPerPage, setRowsPerPage] = useState(LOCATION_ROWS_PER_PAGE);

  /*
   * Changing the search has to send the reader back to page 1 — page 4 of a
   * list that now has one is an empty table. Held as an anchor rather than
   * reset from an effect, so the right page is used on the same render that
   * changed the search, with no flash of the wrong request.
   */
  const signature = JSON.stringify({ query, statusFilter, sort, rowsPerPage });
  const [pageAnchor, setPageAnchor] = useState({ signature, index: 0 });
  const page = pageAnchor.signature === signature ? pageAnchor.index : 0;

  const listQuery = useSettingsPracticeLocationsList(
    {
      page: page + 1, // the API paginates from 1; the paginator counts from 0
      page_size: rowsPerPage,
      ...(query ? { search: query } : {}),
      ...(statusFilter === 'all' ? {} : { status: statusFilter }),
      ...(sort
        ? { ordering: `${sort.direction === 'desc' ? '-' : ''}${API_ORDERING[sort.key]}` }
        : {}),
    },
    { query: { placeholderData: keepPreviousData } },
  );

  const createLocation = useLocationMutation(useSettingsPracticeLocationsCreate);
  const updateLocation = useLocationMutation(useSettingsPracticeLocationsPartialUpdate);
  const archiveLocation = useLocationMutation(useSettingsPracticeLocationsDestroy);

  const visibleRows = (listQuery.data?.data.results ?? []).map(fromApiLocation);
  const matchedRows = listQuery.data?.data.count ?? 0;

  const handleToggleSort = (key: LocationSortKey) => setSort((current) => toggleSort(current, key));

  /** Matches `Paginator`'s `onPageChange` — it passes the event, we ignore it. */
  const handlePageChange = (_event: ChangeEvent<unknown> | null, next: number) =>
    setPageAnchor({ signature, index: next });

  const handleRowsPerPageChange = (next: number) => setRowsPerPage(next);

  /** Direction for a column, or `null` when it isn't the sorted one. */
  const directionFor = (key: LocationSortKey): SortDirection | null =>
    sort?.key === key ? sort.direction : null;

  /** The row menu's switch. Only `status` is sent — nothing else changed. */
  const handleToggleStatus = (location: PracticeLocation) =>
    updateLocation.mutateAsync({
      uuid: location.id,
      data: { status: location.status === 'active' ? 'inactive' : 'active' },
    });

  /** Archive, not destroy: schedules and claims already point at this row. */
  const handleDelete = (id: string) => archiveLocation.mutateAsync({ uuid: id });

  /** Creates or updates, depending on whether an id is given. */
  const handleSave = (draft: PracticeLocationDraft, id: string | null) =>
    id
      ? updateLocation.mutateAsync({ uuid: id, data: toApiLocation(draft) })
      : createLocation.mutateAsync({ data: toApiLocation(draft) });

  return {
    visibleRows,
    matchedRows,
    totalPages: Math.ceil(matchedRows / rowsPerPage),
    page,
    rowsPerPage,
    isLoading: listQuery.isLoading,
    directionFor,
    handleToggleSort,
    handlePageChange,
    handleRowsPerPageChange,
    handleToggleStatus,
    handleDelete,
    handleSave,
  };
}

/** One location by id, for the edit form. `null` until it arrives. */
export function useLocationRecord(id: string | undefined) {
  const query = useSettingsPracticeLocationsRetrieve(id ?? '', {
    // No id means we are creating — do not ask for `locations//`.
    query: { enabled: Boolean(id) },
  });

  return {
    record: query.data ? fromApiLocation(query.data.data) : null,
    isLoading: Boolean(id) && query.isLoading,
    notFound: query.isError,
  };
}

/**
 * Every other location's name, for the form's duplicate check.
 *
 * Fetched whole rather than off the current page: the check has to be able to
 * say "that name is taken" about a location on page three. A practice runs tens
 * of these, not thousands, so one page of 200 is the entire list — and the API
 * is still the authority, answering with its own message if two people add the
 * same name at once.
 */
export function useOtherLocationNames(exceptId: string | undefined) {
  const query = useSettingsPracticeLocationsList({ page_size: 200 });

  return (query.data?.data.results ?? [])
    .filter((row) => row.uuid !== exceptId)
    .map((row) => row.name);
}
