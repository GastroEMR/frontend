import { useState } from 'react';
import { keepPreviousData, useQueryClient } from '@tanstack/react-query';
import type { SortDirection } from '../../../components/common';
import { apiFetchBlob } from '../../../api/client';
import { isForbidden } from '../../../api/error-message';
import { useDebouncedValue } from '../../../hooks/use-debounced-value';
import { useInvalidatingMutation } from '../../../hooks/use-invalidating-mutation';
import { downloadBlob, viewPdf } from '../../../lib/download';
import { getBillingClaimsListQueryKey, useBillingClaimsEobsList, useBillingClaimsList, useBillingClaimsRetrieve } from '../../../sdk/billing-claims';
import {
  getBillingRemitsListQueryKey,
  getBillingRemitsPdfRetrieveUrl,
  getBillingRemitsRetrieveQueryKey,
  useBillingRemitsClaimsPartialUpdate,
  useBillingRemitsClaimsPostCreate,
  useBillingRemitsCreate,
  useBillingRemitsDeleteCreate,
  useBillingRemitsList,
  useBillingRemitsPdfUpdate,
  useBillingRemits835Update,
  getBillingRemits835RetrieveUrl,
  useBillingRemitsPostCreate,
  useBillingRemitsReadCreate,
  useBillingRemitsRetrieve,
  billingRemitsSyncCreate,
  useBillingRemitsUploadCreate,
} from '../../../sdk/billing-remits';
import type { RemitDetail, RemitOutcomeEnum } from '../../../sdk/schemas';
import { useSettingsPracticeProfilesList } from '../../../sdk/settings-practice-profiles';
import { csvParam, oneParam, type BillingFilters } from '../components/billing-format';
import { REMIT_STATUS_LABEL, toRemitRow } from '../components/remits/remits-data';
import { CLAIM_STATUS_LABEL } from '../components/claims/claims-data';
import { useServerPaging } from './use-server-paging';
import { useSyncJob } from './use-sync-job';

export type RemitSortKey = 'received_at' | 'paid_amount';

/** The Remits table: chip (`all`, a posting status, or `denied`), search, funnel (source, patient, provider, service type, paid date), sort and the page. */
export function useRemitsTable(chip: string, search: string, filters: BillingFilters) {
  const posting = chip in REMIT_STATUS_LABEL;
  const [sort, setSort] = useState<{ key: RemitSortKey; direction: SortDirection } | null>(null);
  const term = useDebouncedValue(search.trim());
  const query = {
    outcome: chip === 'all' || posting ? undefined : (chip as RemitOutcomeEnum),
    status: posting ? chip : csvParam(filters.status),
    source: oneParam(filters.source),
    patient: csvParam(filters.patient),
    provider: csvParam(filters.provider),
    kind: oneParam(filters.kind),
    paid_from: filters.paid?.[0] || undefined,
    paid_to: filters.paid?.[1] || undefined,
    search: term || undefined,
    ...(sort ? { ordering: `${sort.direction === 'desc' ? '-' : ''}${sort.key}` } : {}),
  };
  const { params, paging } = useServerPaging(query, undefined, 'remits');
  const list = useBillingRemitsList({ ...query, ...params }, { query: { placeholderData: keepPreviousData } });
  return {
    rows: (list.data?.data.results ?? []).map(toRemitRow),
    paging: paging(list.data?.data.count ?? 0),
    isLoading: list.isLoading,
    isError: list.isError,
    directionFor: (key: RemitSortKey) => (sort?.key === key ? sort.direction : null),
    // Unsorted → ascending → descending → unsorted; another column starts ascending.
    toggleSort: (key: RemitSortKey) => setSort((current) => {
      if (current?.key !== key) return { key, direction: 'asc' };
      return current.direction === 'asc' ? { key, direction: 'desc' } : null;
    }),
  };
}

/**
 * The remit writes. Posting moves money onto claims, so the claims list is
 * refreshed with the remits list.
 */
export function useRemitActions() {
  const lists = [getBillingRemitsListQueryKey(), getBillingClaimsListQueryKey()];
  const queryClient = useQueryClient();
  return {
    post: useInvalidatingMutation(useBillingRemitsPostCreate, lists),
    sync: useSyncJob(billingRemitsSyncCreate, () => {
      for (const queryKey of lists) void queryClient.invalidateQueries({ queryKey });
    }),
    upload: useInvalidatingMutation(useBillingRemitsUploadCreate, lists),
    /** Upload ERA: an 835 read into an Add Remit draft — nothing saved, so nothing to refresh. */
    read: useBillingRemitsReadCreate(),
    /** A paper EOB keyed in by hand (W7). */
    create: useInvalidatingMutation(useBillingRemitsCreate, lists),
    /** Delete Remit: one added here by mistake, before anything is posted — its claims step back, so both lists refresh. */
    remove: useInvalidatingMutation(useBillingRemitsDeleteCreate, lists),
    /** Its scanned EOB, kept with the remit. */
    uploadPdf: useInvalidatingMutation(useBillingRemitsPdfUpdate, lists),
    /** Keeps the 835 an Add Remit was read from (`remits/<uuid>/835/`). */
    uploadEra: useInvalidatingMutation(useBillingRemits835Update, lists),
  };
}

/** One remit for its page, and the writes made from it — each answers with the remit, which replaces the cached one. */
export function useRemitDetail(uuid: string) {
  const queryClient = useQueryClient();
  const detail = useBillingRemitsRetrieve(uuid);
  const onSuccess = (response: { data: RemitDetail }) => {
    queryClient.setQueryData(getBillingRemitsRetrieveQueryKey(uuid), response);
    void queryClient.invalidateQueries({ queryKey: getBillingRemitsListQueryKey() });
    void queryClient.invalidateQueries({ queryKey: getBillingClaimsListQueryKey() });
  };
  return {
    remit: detail.data?.data,
    isLoading: detail.isLoading,
    isError: detail.isError,
    post: useBillingRemitsPostCreate({ mutation: { onSuccess } }),
    update: useBillingRemitsClaimsPartialUpdate({ mutation: { onSuccess } }),
    /** Post ERA: one claim posted as the biller reviewed it. */
    postReviewed: useBillingRemitsClaimsPostCreate({ mutation: { onSuccess } }),
  };
}

/** Our claims searched as typed, for matching an unmatched remit claim by hand — each with its status, so a Closed one stands out. */
export function useClaimSearch(search: string) {
  const term = useDebouncedValue(search.trim());
  const query = useBillingClaimsList({ page_size: 20, search: term || undefined });
  const options = (query.data?.data.results ?? []).map((claim) => ({
    key: claim.uuid,
    value: `${claim.claim_number ?? 'New claim'} · ${claim.patient.name} · ${claim.service_date} · ${CLAIM_STATUS_LABEL[claim.status] ?? claim.status}`,
  }));
  return { options, loading: query.isFetching, denied: isForbidden(query.error) };
}

/**
 * The remit's document in the PDF reader: Claim.MD's printable ERA, or a manual
 * remit's scanned EOB. Through `apiFetchBlob`: the SDK's
 * mutator reads every body as text, which would corrupt the PDF.
 */
export async function openRemitPdf(uuid: string) {
  viewPdf(await apiFetchBlob(getBillingRemitsPdfRetrieveUrl(uuid)), 'Remittance advice');
}

/** Claims → Show EOB: one claim's part of a remit's printable ERA (the whole scanned EOB for a manual remit). */
export async function openClaimEobPdf(remitUuid: string, claimUuid: string) {
  viewPdf(await apiFetchBlob(`${getBillingRemitsPdfRetrieveUrl(remitUuid)}?claim=${encodeURIComponent(claimUuid)}`), 'Explanation of benefits');
}

/** Claims → Show EOB: the EOBs the payer sent for a claim, newest first; read once the dialog opens. */
export function useClaimEobs(claimUuid: string) {
  const query = useBillingClaimsEobsList(claimUuid, { query: { enabled: Boolean(claimUuid) } });
  return { eobs: query.data?.data ?? [], isLoading: query.isLoading, error: query.error };
}

/** The 835 a remit was read from, saved as the biller uploaded it. Through `apiFetchBlob`, like the PDF. */
export async function downloadRemitEra(uuid: string, checkNumber: string) {
  downloadBlob(`${checkNumber.replace(/[^A-Za-z0-9_-]/g, '_') || uuid}.835`, await apiFetchBlob(getBillingRemits835RetrieveUrl(uuid)));
}

/** One claim's lines, for keying in what an EOB paid on each. */
export function useClaimLines(uuid: string) {
  const query = useBillingClaimsRetrieve(uuid, { query: { enabled: !!uuid } });
  const claim = query.data?.data;
  return { lines: claim?.lines, claim, isLoading: query.isLoading, denied: isForbidden(query.error) };
}

/** The practice's billing entities (Clinic, ASC) — a handful, never paged. */
export function useBillingPracticeOptions() {
  const query = useSettingsPracticeProfilesList({ query: { staleTime: 5 * 60 * 1000 } });
  const options = (query.data?.data ?? []).map((practice) => ({ value: practice.uuid, label: practice.name }));
  return { options, denied: isForbidden(query.error) };
}
