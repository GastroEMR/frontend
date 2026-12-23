import { keepPreviousData } from '@tanstack/react-query';
import { apiFetchBlob } from '../../../api/client';
import { isForbidden } from '../../../api/error-message';
import { downloadBlob } from '../../../lib/download';
import {
  getBillingCollectionsExportRetrieveUrl,
  useBillingCollectionsAgencyCreate,
  useBillingCollectionsAgencyReleaseCreate,
  useBillingCollectionsList,
  useBillingCollectionsNoticesCreate,
  useBillingCollectionsRetrieve,
  useBillingPaymentPlansCreate,
} from '../../../sdk/billing-collections';
import type {
  BillingCollectionsListAttempts,
  BillingCollectionsListBalance,
  BillingCollectionsListEntity,
  BillingCollectionsListParams,
} from '../../../sdk/schemas';
import { csvParam, oneParam, type BillingFilters } from '../components/billing-format';
import { useBillingRefresh } from './use-payments';
import { useServerPaging } from './use-server-paging';

/** The funnel's answers as the API's params — the list and the export read the same ones. */
export const collectionParams = (filters: BillingFilters): BillingCollectionsListParams => ({
  status: csvParam(filters.status),
  bucket: csvParam(filters.bucket),
  attempts: oneParam(filters.attempts) as BillingCollectionsListAttempts | undefined,
  entity: oneParam(filters.entity) as BillingCollectionsListEntity | undefined,
  balance: oneParam(filters.balance) as BillingCollectionsListBalance | undefined,
});

/** Patient Collection: one row per patient with a balance, newest balance first. */
export function useCollectionsTable(filters: BillingFilters) {
  const query = collectionParams(filters);
  const { params, paging } = useServerPaging(query);
  const list = useBillingCollectionsList({ ...query, ...params }, { query: { placeholderData: keepPreviousData } });
  return {
    rows: list.data?.data.results ?? [],
    paging: paging(list.data?.data.count ?? 0),
    isLoading: list.isLoading,
    isError: list.isError,
  };
}

/** One account (patient uuid) for the account dialog; nothing is fetched while null. */
export function useCollectionAccount(patientUuid: string | null) {
  const query = useBillingCollectionsRetrieve(patientUuid ?? '', { query: { enabled: !!patientUuid } });
  return { account: query.data?.data, isLoading: query.isLoading, isError: query.isError, denied: isForbidden(query.error) };
}

/** Notices, agency hand-off and payment plans — each changes a row's status, so billing reads refresh. */
export function useCollectionActions() {
  const mutation = { mutation: { onSuccess: useBillingRefresh() } };
  return {
    notices: useBillingCollectionsNoticesCreate(mutation),
    agency: useBillingCollectionsAgencyCreate(mutation),
    release: useBillingCollectionsAgencyReleaseCreate(mutation),
    startPlan: useBillingPaymentPlansCreate(mutation),
  };
}

/** The filtered list as CSV. Through `apiFetchBlob`: the SDK's mutator reads every body as text. */
export async function exportCollections(filters: BillingFilters) {
  downloadBlob('patient-collection.csv', await apiFetchBlob(getBillingCollectionsExportRetrieveUrl(collectionParams(filters))));
}
