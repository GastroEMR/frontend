import { keepPreviousData } from '@tanstack/react-query';
import {
  useBillingArPatientsList,
  useBillingArPatientsRetrieve,
  useBillingArPayersList,
  useBillingArPayersRetrieve,
  useBillingArSummaryRetrieve,
} from '../../../sdk/billing-ar';
import type { BillingArSummaryRetrieveWidth } from '../../../sdk/schemas';
import { useServerPaging } from './use-server-paging';

export type ArKind = 'patient' | 'insurance';

export interface ArQuery {
  asOf: string;
  /** The From date filter (`YYYY-MM-DD`): only documents billed on or after it; empty = everything. */
  since: string;
  width: number;
}

const params = ({ asOf, since, width }: ArQuery) => ({
  as_of: asOf, width: width as BillingArSummaryRetrieveWidth, ...(since ? { date_from: since } : {}),
});

/** Patient vs insurance dues per aging column, for the chart. */
export function useArSummary(query: ArQuery, enabled: boolean) {
  return useBillingArSummaryRetrieve(params(query), { query: { enabled, placeholderData: keepPreviousData } });
}

/** One page of the Patient or Insurance listing, with the column labels and the totals over the whole set. */
export function useArList(kind: ArKind, query: ArQuery, search: string, enabled: boolean) {
  const { params: page, paging } = useServerPaging({ kind, ...query, search });
  const request = { ...params(query), ...page, ...(search ? { search } : {}) };
  const options = { query: { placeholderData: keepPreviousData } };
  const patients = useBillingArPatientsList(request, { query: { ...options.query, enabled: enabled && kind === 'patient' } });
  const payers = useBillingArPayersList(request, { query: { ...options.query, enabled: enabled && kind === 'insurance' } });
  const list = kind === 'patient' ? patients : payers;
  const data = list.data?.data;
  return { data, paging: paging(data?.count ?? 0), isLoading: list.isLoading, isError: list.isError };
}

/** One account drilled into: its aged row and the documents behind it. */
export function useArAccount(kind: ArKind, uuid: string, query: ArQuery) {
  const patient = useBillingArPatientsRetrieve(uuid, params(query), { query: { enabled: kind === 'patient' } });
  const payer = useBillingArPayersRetrieve(uuid, params(query), { query: { enabled: kind === 'insurance' } });
  return kind === 'patient' ? patient : payer;
}
