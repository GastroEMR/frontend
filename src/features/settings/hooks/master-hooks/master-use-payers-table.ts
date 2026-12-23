import { isForbidden } from '../../../../api/error-message';
import { useInvalidatingMutation } from '../../../../hooks/use-invalidating-mutation';
import {
  getBillingEnrollmentsListQueryKey,
  useBillingEnrollmentsCreate,
  useBillingEnrollmentsList,
} from '../../../../sdk/billing-enrollment';
import { useSettingsMasterPayersList } from '../../../../sdk/settings-master-payers';
import { useSettingsPracticeProfilesList } from '../../../../sdk/settings-practice-profiles';
import type { Payer as ApiPayer } from '../../../../sdk/schemas';
import { fromApiAddress, toApiAddress } from '../../address-api';
import { favoriteParams, statusParams, useMasterServerTable, type EntityStatusFilter } from './master-use-table';
import type { Payer, PayerSortKey, PostalAddress } from '../../types';

/** Frontend sort keys -> the API's `ordering` field names. */
const API_ORDERING: Record<PayerSortKey, string> = {
  name: 'name',
  payerId: 'payer_id',
  type: 'payer_type',
  status: 'status',
};

/** API row -> the feature's own shape; `id` carries the API's `uuid`. */
export const fromApiPayer = (row: ApiPayer): Payer => ({
  id: row.uuid,
  name: row.name,
  payerId: row.payer_id,
  type: row.payer_type,
  status: row.is_active ? 'active' : 'inactive',
  isFavorite: row.is_favorite ?? false,
  ...fromApiAddress(row.address),
});

/** Drawer values -> the API body. The drawers stay API-ignorant. */
export const toApiPayer = (values: { name: string; payerId: string; type: string } & PostalAddress) => ({
  name: values.name,
  payer_id: values.payerId,
  payer_type: values.type,
  // The claims mailing address the CMS-1500 carrier block prints.
  address: toApiAddress(values),
});

/**
 * Search, sort and paging for the Payer list, served by
 * `/api/settings/master/payers/`.
 */
export function useMasterPayersTable(search: string, statusFilter: EntityStatusFilter, favoritesOnly = false) {
  return useMasterServerTable<ApiPayer, Payer, PayerSortKey>({
    search,
    extraParams: { ...statusParams(statusFilter), ...favoriteParams(favoritesOnly) },
    orderingFor: API_ORDERING,
    fromApi: fromApiPayer,
    useList: useSettingsMasterPayersList,
  });
}

/**
 * A payer's enrollments per billing entity (Clinic, ASC), for the view drawer.
 * The two reads are independent — neither waits on the other — and a refused
 * one is reported as `denied`, never thrown.
 */
export function usePayerEnrollments(payerUuid: string) {
  const practices = useSettingsPracticeProfilesList();
  const enrollments = useBillingEnrollmentsList({ payer: payerUuid });
  const enroll = useInvalidatingMutation(useBillingEnrollmentsCreate, getBillingEnrollmentsListQueryKey());

  return {
    practices: practices.data?.data ?? [],
    enrollments: enrollments.data?.data ?? [],
    isLoading: practices.isLoading || enrollments.isLoading,
    denied: isForbidden(practices.error) || isForbidden(enrollments.error),
    enroll,
  };
}
