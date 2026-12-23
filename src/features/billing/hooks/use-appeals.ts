import { keepPreviousData } from '@tanstack/react-query';
import { apiFetchBlob } from '../../../api/client';
import { useDebouncedValue } from '../../../hooks/use-debounced-value';
import { useInvalidatingMutation } from '../../../hooks/use-invalidating-mutation';
import { downloadBlob } from '../../../lib/download';
import { printPdfBlob } from '../../../lib/print-to-pdf';
import {
  getBillingAppealsListQueryKey,
  getBillingAppealsPdfRetrieveUrl,
  getBillingClaimsAppealsListQueryKey,
  useBillingAppealsList,
  useBillingAppealsMailCreate,
  useBillingAppealsPartialUpdate,
  useBillingAppealsWithdrawCreate,
  useBillingClaimsAppealsCreate,
  useBillingClaimsAppealsList,
} from '../../../sdk/billing-appeals';
import { getBillingClaimsListQueryKey, getBillingClaimsRetrieveQueryKey } from '../../../sdk/billing-claims';
import type { Appeal, AppealStatusEnum } from '../../../sdk/schemas';
import { csvParam } from '../components/billing-format';
import { useServerPaging } from './use-server-paging';

/** The Appeals list: the statuses picked (none → every appeal), search, and the page. */
export function useAppealsTable(statuses: readonly AppealStatusEnum[], search: string) {
  const term = useDebouncedValue(search.trim());
  const query = { status: csvParam([...statuses]), search: term || undefined };
  const { params, paging } = useServerPaging(query);
  const list = useBillingAppealsList({ ...query, ...params }, { query: { placeholderData: keepPreviousData } });
  return {
    rows: list.data?.data.results ?? [],
    paging: paging(list.data?.data.count ?? 0),
    isLoading: list.isLoading,
    isError: list.isError,
  };
}

/** A draft or mailed appeal is the claim's open one; a withdrawn one is history. */
export const isOpenAppeal = (appeal: Appeal) => appeal.status !== 'withdrawn';

/**
 * One claim's appeal and every write on it. Each write refreshes the claim's appeals, the Appeals list,
 * the claims list and the claim itself (mailing and withdrawing move the claim's status).
 */
export function useClaimAppeal(claimUuid: string) {
  const query = useBillingClaimsAppealsList(claimUuid);
  const keys = [
    getBillingClaimsAppealsListQueryKey(claimUuid), getBillingAppealsListQueryKey(),
    getBillingClaimsListQueryKey(), getBillingClaimsRetrieveQueryKey(claimUuid),
  ];
  const appeals = query.data?.data ?? [];
  return {
    appeal: appeals.find(isOpenAppeal) ?? null,
    isLoading: query.isLoading,
    error: query.error,
    draft: useInvalidatingMutation(useBillingClaimsAppealsCreate, keys),
    save: useInvalidatingMutation(useBillingAppealsPartialUpdate, keys),
    mail: useInvalidatingMutation(useBillingAppealsMailCreate, keys),
    withdraw: useInvalidatingMutation(useBillingAppealsWithdrawCreate, keys),
  };
}

/** The appeal packet (letter + evidence) as one PDF, saved or handed to the browser's print dialog. */
export async function appealPdf(appeal: Appeal, action: 'download' | 'print') {
  const blob = await apiFetchBlob(getBillingAppealsPdfRetrieveUrl(appeal.uuid));
  const name = `appeal-${appeal.claim.claim_number ?? 'claim'}`;
  if (action === 'print') printPdfBlob(blob, name);
  else downloadBlob(`${name}.pdf`, blob);
}
