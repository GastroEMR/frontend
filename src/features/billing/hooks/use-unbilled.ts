import { keepPreviousData } from '@tanstack/react-query';
import { useDebouncedValue } from '../../../hooks/use-debounced-value';
import { useInvalidatingMutation } from '../../../hooks/use-invalidating-mutation';
import {
  getBillingUnbilledListQueryKey,
  useBillingClaimsCreate,
  useBillingUnbilledList,
} from '../../../sdk/billing-claims';
import { useBillingInvoicesCreate } from '../../../sdk/billing-invoices';
import type { BillingUnbilledListKind } from '../../../sdk/schemas';
import { getSchedulingEligibilityCheckListQueryKey, useSchedulingEligibilityCheckCreate } from '../../../sdk/scheduling-eligibility';
import { csvParam, oneParam, type BillingFilters } from '../components/billing-format';
import { useBillingRefresh } from './use-payments';
import { useServerPaging } from './use-server-paging';

/**
 * Unbilled Encounters: finished visits not billed yet, insured and self-pay in one
 * list (each row carries its `coverage`), and the ways out — claims (one row, or the
 * ticked ones) or an invoice. A billed visit leaves this list and lands
 * on Claims / Invoice, so those are refreshed too.
 */
export function useUnbilled(search: string, filters: BillingFilters, start?: { page?: number; size?: number }) {
  const term = useDebouncedValue(search.trim());
  const query = {
    kind: oneParam(filters.kind) as BillingUnbilledListKind | undefined,
    payer: csvParam(filters.payer),
    provider: csvParam(filters.provider),
    pos: csvParam(filters.pos),
    search: term || undefined,
  };
  const { params, paging } = useServerPaging(query, start);
  const list = useBillingUnbilledList({ ...query, ...params }, { query: { placeholderData: keepPreviousData } });

  // Claims create also raises the Non-Covered invoice for a split visit's Patient lines, so every billing
  // read — the patient chart's ledger, invoices and claims included — refreshes.
  const mutation = { mutation: { onSuccess: useBillingRefresh() } };
  const create = useBillingClaimsCreate(mutation);
  const createInvoice = useBillingInvoicesCreate(mutation);

  return {
    rows: list.data?.data.results ?? [],
    paging: paging(list.data?.data.count ?? 0),
    isLoading: list.isLoading,
    isError: list.isError,
    create,
    createInvoice,
  };
}

/** Check eligibility from a row's kebab: the visit's own check (date, provider, policy from it); the row's shield refetches. */
export const useVisitEligibility = () =>
  useInvalidatingMutation(useSchedulingEligibilityCheckCreate, [getBillingUnbilledListQueryKey(), getSchedulingEligibilityCheckListQueryKey()]);
