import { useSettingsMasterPharmaciesList } from '../../../../sdk/settings-master-pharmacies';
import type { Pharmacy as ApiPharmacy } from '../../../../sdk/schemas';
import { favoriteParams, statusParams, useMasterServerTable, type EntityStatusFilter } from './master-use-table';
import { toApiAddress } from '../../address-api';
import type { Pharmacy, PharmacySortKey } from '../../types';

/** Frontend sort keys -> the API's `ordering` field names. */
const API_ORDERING: Record<PharmacySortKey, string> = {
  name: 'name',
  type: 'pharmacy_type',
  status: 'status',
};

/** API row -> the feature's own shape; `id` carries the API's `uuid`. */
export const fromApiPharmacy = (row: ApiPharmacy): Pharmacy => ({
  id: row.uuid,
  name: row.name,
  type: row.pharmacy_type || undefined,
  contactPerson: row.contact_person || undefined,
  email: row.email || undefined,
  open24Hours: row.open_24_hours || undefined,
  addressLine1: row.address?.address_line1 || undefined,
  addressLine2: row.address?.address_line2 || undefined,
  city: row.address?.city || undefined,
  state: row.address?.state || undefined,
  zip: row.address?.zip || undefined,
  phone: row.phone || undefined,
  fax: row.fax || undefined,
  rcopiaId: row.rcopia_id || undefined,
  status: row.is_active ? 'active' : 'inactive',
  isFavorite: row.is_favorite ?? false,
});

/** Drawer values -> the API body. The drawers stay API-ignorant. */
export const toApiPharmacy = (values: {
  name: string;
  type?: string;
  contactPerson?: string;
  email?: string;
  open24Hours?: string;
  addressLine1?: string;
  addressLine2?: string;
  city?: string;
  state?: string;
  zip?: string;
  phone?: string;
  fax?: string;
  rcopiaId?: string;
}) => ({
  name: values.name,
  pharmacy_type: values.type ?? '',
  contact_person: values.contactPerson ?? '',
  email: values.email ?? '',
  open_24_hours: values.open24Hours ?? '',
  address: toApiAddress(values),
  phone: values.phone ?? '',
  fax: values.fax ?? '',
  rcopia_id: values.rcopiaId ?? '',
});

/**
 * Search, sort and paging for the Pharmacy list, served by
 * `/api/settings/master/pharmacies/`.
 */
export function useMasterPharmaciesTable(search: string, statusFilter: EntityStatusFilter, favoritesOnly = false) {
  return useMasterServerTable<ApiPharmacy, Pharmacy, PharmacySortKey>({
    search,
    extraParams: { ...statusParams(statusFilter), ...favoriteParams(favoritesOnly) },
    orderingFor: API_ORDERING,
    fromApi: fromApiPharmacy,
    useList: useSettingsMasterPharmaciesList,
  });
}
