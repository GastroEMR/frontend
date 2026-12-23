import { useState } from 'react';
import { keepPreviousData, useQueries, useQueryClient } from '@tanstack/react-query';
import { isForbidden } from '../../../api/error-message';
import { useDebouncedValue } from '../../../hooks/use-debounced-value';
import { useInvalidatingMutation } from '../../../hooks/use-invalidating-mutation';
import { useCan } from '../../auth/hooks/use-permissions';
import { useSyncJob } from './use-sync-job';
import { useBillingRefresh } from './use-payments';
import {
  billingClaimsAttachmentsRetrieve,
  getBillingClaimsListQueryKey,
  getBillingClaimsPaperFormRetrieveQueryOptions,
  getBillingClaimsRetrieveQueryKey,
  useBillingClaimsAttachmentsCreate,
  useBillingClaimsAttachmentsDestroy,
  useBillingClaimsCorrectCreate,
  useBillingClaimsReopenCreate,
  useBillingClaimsList,
  useBillingClaimsNotesCreate,
  useBillingClaimsPartialUpdate,
  useBillingClaimsRetrieve,
  useBillingClaimsScrubCreate,
  useBillingClaimsSecondaryCreate,
  useBillingClaimsSubmitCreate,
  billingClaimsSyncCreate,
  useBillingClaimsTransferToPatientCreate,
} from '../../../sdk/billing-claims';
import type { ClaimStatusEnum, FormEnum, PaperForm } from '../../../sdk/schemas';
import { usePatientsRetrieve } from '../../../sdk/patients';
import { getBillingInvoicesPaperFormRetrieveQueryOptions, useBillingInvoicesList } from '../../../sdk/billing-invoices';
import type { SortDirection } from '../../../components/common';
import { csvParam, oneParam, type BillingFilters } from '../components/billing-format';
import { CLAIM_STATUS_VALUE, policyLabel } from '../components/claims/claims-data';
import { useServerPaging } from './use-server-paging';

/** Statuses where the clearing house has the claim and its answer (accepted or rejected) is still to come. */
const AWAITING_CLEARING_HOUSE: readonly ClaimStatusEnum[] = ['submitted', 'resubmitted'];
const CLEARING_HOUSE_POLL_MS = 10_000;

/** Columns the claims list sorts by — the API's `ordering` field names. */
export type ClaimSortKey = 'created_at' | 'claim_number' | 'service_date' | 'total_charge' | 'updated_at' | 'status';

/**
 * The Claims table: chip, search, funnel, the user's column sort (none by
 * default — the API's newest-first stands), and the page.
 */
export function useClaimsTable(chip: string, search: string, filters: BillingFilters, start?: { page?: number; size?: number }) {
  const [sort, setSort] = useState<{ key: ClaimSortKey; direction: SortDirection } | null>(null);
  const term = useDebouncedValue(search.trim());
  // A chip names one status; under All the funnel's statuses apply.
  const statuses = chip === 'all' ? (filters.status ?? []) : [chip];
  const query = {
    status: csvParam(statuses.map((label) => CLAIM_STATUS_VALUE[label])),
    payer: csvParam(filters.payer),
    practice: oneParam(filters.practice),
    search: term || undefined,
    ...(sort ? { ordering: `${sort.direction === 'desc' ? '-' : ''}${sort.key}` } : {}),
  };
  const { params, paging } = useServerPaging(query, start);
  const list = useBillingClaimsList({ ...query, ...params }, {
    query: {
      placeholderData: keepPreviousData,
      staleTime: CLEARING_HOUSE_POLL_MS,
      // A claim at the clearing house changes status without anyone clicking: keep the table current while one is on the page.
      refetchInterval: (q) => (q.state.data?.data.results.some((row) => AWAITING_CLEARING_HOUSE.includes(row.status)) ? CLEARING_HOUSE_POLL_MS : false),
    },
  });

  return {
    rows: list.data?.data.results ?? [],
    paging: paging(list.data?.data.count ?? 0),
    isLoading: list.isLoading,
    isError: list.isError,
    directionFor: (key: ClaimSortKey) => (sort?.key === key ? sort.direction : null),
    // Unsorted → ascending → descending → unsorted; another column starts ascending.
    toggleSort: (key: ClaimSortKey) => setSort((current) => {
      if (current?.key !== key) return { key, direction: 'asc' };
      return current.direction === 'asc' ? { key, direction: 'desc' } : null;
    }),
  };
}

/**
 * The ICN Void Claim needs: the claim's own (`payer_claim_number`), read from its detail since the list leaves it
 * out. `icnOnFile` is undefined while loading or when the read is refused — the dialog then lets the API decide.
 */
export function useClaimIcn(uuid: string) {
  const detail = useBillingClaimsRetrieve(uuid, { query: { refetchOnMount: 'always' } });
  const icn = detail.data?.data.payer_claim_number;
  return {
    icn: icn ?? '',
    icnOnFile: icn === undefined ? undefined : icn.trim() !== '',
    isLoading: detail.isLoading,
    denied: isForbidden(detail.error),
  };
}

/** Every claim write the Claims tab starts; each refreshes the list. */
export function useClaimActions() {
  const list = getBillingClaimsListQueryKey();
  const queryClient = useQueryClient();
  return {
    scrub: useInvalidatingMutation(useBillingClaimsScrubCreate, list),
    submit: useInvalidatingMutation(useBillingClaimsSubmitCreate, list),
    correct: useInvalidatingMutation(useBillingClaimsCorrectCreate, list),
    reopen: useInvalidatingMutation(useBillingClaimsReopenCreate, list),
    secondary: useInvalidatingMutation(useBillingClaimsSecondaryCreate, list),
    // A sync can move any claim, so every open claim page refreshes too, not only the list.
    sync: useSyncJob(billingClaimsSyncCreate, () => {
      void queryClient.invalidateQueries({
        predicate: ({ queryKey }) => typeof queryKey[0] === 'string' && queryKey[0].startsWith(getBillingClaimsListQueryKey()[0]),
      });
    }),
  };
}

/**
 * Post & Submit to Secondary: the secondary claim(s) a post just built, scrubbed and — those that come out
 * Ready — sent to the clearing house. Resolves to the sentence for the toast; one with scrub errors stays in
 * Scrub Error for the biller. `allowed` needs both the scrub and the submit code.
 */
export function useSubmitSecondary() {
  const list = getBillingClaimsListQueryKey();
  const scrub = useInvalidatingMutation(useBillingClaimsScrubCreate, list);
  const submit = useInvalidatingMutation(useBillingClaimsSubmitCreate, list);
  const canScrub = useCan('billing.scrub_claim');
  const canSubmit = useCan('billing.submit_claim');
  const allowed = canScrub && canSubmit;
  const run = async (claims: string[]) => {
    const { data } = await scrub.mutateAsync({ data: { claims } });
    const ready = data.claims.filter((claim) => claim.status === 'ready');
    const stuck = data.claims.length - ready.length;
    const held = stuck ? ` ${stuck} secondary claim(s) have scrub errors — fix them under Claims → Scrub Error.` : '';
    if (!ready.length) return held.trim();
    const sent = await submit.mutateAsync({ data: { claims: ready.map((claim) => claim.uuid), channel: 'edi' } });
    return `Secondary: ${sent.data.message}${held}`;
  };
  return { run, allowed, isPending: scrub.isPending || submit.isPending };
}

/** One claim for the editor, and its save — the reply (re-scrubbed) replaces the cached claim. */
export function useClaimEditor(uuid: string) {
  const queryClient = useQueryClient();
  const detail = useBillingClaimsRetrieve(uuid, {
    query: {
      // The app-wide 30s freshness left a claim page showing old data after the clearing house answered.
      staleTime: CLEARING_HOUSE_POLL_MS,
      // Reopening a claim must not show the copy cached before the clearing house answered.
      refetchOnMount: 'always',
      // While the answer is pending, check for it so a CH rejection (status, reason, history) shows without a refresh.
      refetchInterval: (query) => {
        const status = query.state.data?.data.status;
        return status && AWAITING_CLEARING_HOUSE.includes(status) ? CLEARING_HOUSE_POLL_MS : false;
      },
    },
  });
  const save = useBillingClaimsPartialUpdate({
    mutation: {
      onSuccess: (response) => {
        queryClient.setQueryData(getBillingClaimsRetrieveQueryKey(uuid), response);
        void queryClient.invalidateQueries({ queryKey: getBillingClaimsListQueryKey() });
      },
    },
  });
  return { claim: detail.data?.data, isLoading: detail.isLoading, isError: detail.isError, save };
}

/** Submit one claim from its own page: refreshes the page's claim and the list. */
export function useSubmitClaim(uuid: string) {
  const queryClient = useQueryClient();
  return useBillingClaimsSubmitCreate({
    mutation: {
      onSuccess: () => {
        void queryClient.invalidateQueries({ queryKey: getBillingClaimsRetrieveQueryKey(uuid) });
        void queryClient.invalidateQueries({ queryKey: getBillingClaimsListQueryKey() });
      },
    },
  });
}

/** The patient's policies, for the claim's Policy select (the chart carries them). */
export function usePolicyOptions(patientUuid: string) {
  const query = usePatientsRetrieve(patientUuid, { query: { enabled: !!patientUuid } });
  const options = (query.data?.data.insurances ?? []).map((policy) => ({
    value: String(policy.uuid),
    label: policyLabel({
      payer_name: String(policy.payer_name ?? ''), coverage_order: String(policy.coverage_order ?? ''),
      insurance_plan: String(policy.insurance_plan ?? ''), member_id: String(policy.member_id ?? ''),
    }),
  }));
  return { options, denied: isForbidden(query.error) };
}

/** The drawer's side writes — notes and attachments; each refreshes the open claim and the list. */
export function useClaimSideWrites(uuid: string) {
  const keys = [getBillingClaimsRetrieveQueryKey(uuid), getBillingClaimsListQueryKey()];
  return {
    addNote: useInvalidatingMutation(useBillingClaimsNotesCreate, keys),
    upload: useInvalidatingMutation(useBillingClaimsAttachmentsCreate, keys),
    remove: useInvalidatingMutation(useBillingClaimsAttachmentsDestroy, keys),
  };
}

/** One claim's lines and the move of its remaining balance to the patient (W20). */
export function useClaimTransfer(uuid: string) {
  const detail = useBillingClaimsRetrieve(uuid);
  // The transfer raises a patient invoice, so the chart's ledger and invoices change with the claim.
  const transfer = useBillingClaimsTransferToPatientCreate({ mutation: { onSuccess: useBillingRefresh() } });
  return { claim: detail.data?.data, isLoading: detail.isLoading, isError: detail.isError, transfer };
}

/** The paper form of each claim, in the order asked. */
export function usePaperForms(claims: readonly { uuid: string; form: FormEnum; source?: 'claim' | 'invoice' }[]) {
  const results = useQueries({
    // `invoice`: an Out of Network invoice's form, the one the patient sends their insurer (no claim behind it).
    queries: claims.map((claim) => (claim.source === 'invoice'
      ? getBillingInvoicesPaperFormRetrieveQueryOptions(claim.uuid, { form: claim.form })
      : getBillingClaimsPaperFormRetrieveQueryOptions(claim.uuid, { form: claim.form }))),
  });
  return {
    forms: results.flatMap((result): PaperForm[] => (result.data ? [result.data.data] : [])),
    isLoading: results.some((result) => result.isLoading),
    error: results.find((result) => result.error)?.error ?? null,
  };
}

/** An attachment in a new tab, through the short-lived link the API signs for it. */
export async function openClaimAttachment(claimUuid: string, attachmentUuid: string) {
  const { data } = await billingClaimsAttachmentsRetrieve(claimUuid, attachmentUuid);
  window.open(data.url, '_blank', 'noopener');
}

/** The claim's patient invoices (its share, a transfer, a split visit's), read once the activity drawer opens. */
export function useClaimInvoices(claim: string, enabled: boolean) {
  const query = useBillingInvoicesList({ claim, page_size: 50 }, { query: { enabled } });
  return { invoices: query.data?.data.results ?? [], isLoading: query.isLoading, denied: isForbidden(query.error) };
}
