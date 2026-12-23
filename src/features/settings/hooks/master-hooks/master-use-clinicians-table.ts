import { useSettingsMasterCliniciansList } from '../../../../sdk/settings-master-clinicians';
import type { Clinician as ApiClinician } from '../../../../sdk/schemas';
import { favoriteParams, statusParams, useMasterServerTable, type EntityStatusFilter } from './master-use-table';
import { toApiAddress } from '../../address-api';
import type { Clinician, ClinicianSortKey } from '../../types';

/**
 * Frontend sort keys -> the API's `ordering` field names. The Name column is a
 * directory ("Last, First"), so it orders by surname.
 */
const API_ORDERING: Record<ClinicianSortKey, string> = {
  name: 'last_name',
  clinicName: 'clinic_name',
  status: 'status',
};

/** API row -> the feature's own shape; `id` carries the API's `uuid`. */
export const fromApiClinician = (row: ApiClinician): Clinician => ({
  id: row.uuid,
  lastName: row.last_name,
  firstName: row.first_name,
  middleName: row.middle_name || undefined,
  title: row.title || undefined,
  suffix: row.suffix || undefined,
  clinicName: row.clinic_name || undefined,
  addressLine1: row.address?.address_line1 || undefined,
  addressLine2: row.address?.address_line2 || undefined,
  city: row.address?.city || undefined,
  state: row.address?.state || undefined,
  zip: row.address?.zip || undefined,
  phone: row.phone || undefined,
  fax: row.fax || undefined,
  status: row.is_active ? 'active' : 'inactive',
  isFavorite: row.is_favorite ?? false,
});

/** Drawer values -> the API body. The drawers stay API-ignorant. */
export const toApiClinician = (values: {
  lastName: string;
  firstName: string;
  middleName?: string;
  title?: string;
  suffix?: string;
  clinicName?: string;
  addressLine1?: string;
  addressLine2?: string;
  city?: string;
  state?: string;
  zip?: string;
  phone?: string;
  fax?: string;
}) => ({
  last_name: values.lastName,
  first_name: values.firstName,
  middle_name: values.middleName ?? '',
  title: values.title ?? '',
  suffix: values.suffix ?? '',
  clinic_name: values.clinicName ?? '',
  address: toApiAddress(values),
  phone: values.phone ?? '',
  fax: values.fax ?? '',
});

/**
 * Search, sort and paging for the Clinician Directory, served by
 * `/api/settings/master/clinicians/`.
 */
export function useMasterCliniciansTable(search: string, statusFilter: EntityStatusFilter, favoritesOnly = false) {
  return useMasterServerTable<ApiClinician, Clinician, ClinicianSortKey>({
    search,
    extraParams: { ...statusParams(statusFilter), ...favoriteParams(favoritesOnly) },
    orderingFor: API_ORDERING,
    fromApi: fromApiClinician,
    useList: useSettingsMasterCliniciansList,
  });
}
