import { keepPreviousData } from '@tanstack/react-query';
import { useDebouncedValue } from '../../../hooks/use-debounced-value';
import { useInvalidatingMutation } from '../../../hooks/use-invalidating-mutation';
import {
  getBillingCancelledAppointmentsListQueryKey, getBillingInvoicesListQueryKey, useBillingCancelledAppointmentsList,
  useBillingCancelledAppointmentsWriteOffCreate,
} from '../../../sdk/billing-invoices';
import type { BillingCancelledAppointmentsListInvoiced } from '../../../sdk/schemas';
import { csvParam, oneParam, type BillingFilters } from '../components/billing-format';
import { useServerPaging } from './use-server-paging';

/**
 * Cancelled Appointments: every cancelled or no-show visit with the fee the cancellation policy puts on it
 * and the Cancellation Fee invoice already raised for it. Raising one happens on the invoice page
 * (`/billing/invoices/new?cancelled=`), which refreshes the Invoice list; this list is refetched on return.
 */
export function useCancelledAppointments(search: string, filters: BillingFilters) {
  const term = useDebouncedValue(search.trim());
  const query = {
    invoiced: oneParam(filters.invoiced) as BillingCancelledAppointmentsListInvoiced | undefined,
    provider: csvParam(filters.provider),
    search: term || undefined,
  };
  const { params, paging } = useServerPaging(query);
  const list = useBillingCancelledAppointmentsList({ ...query, ...params }, { query: { placeholderData: keepPreviousData } });
  // A write-off raises or closes an invoice, so the Invoice list is stale too.
  const writeOff = useInvalidatingMutation(useBillingCancelledAppointmentsWriteOffCreate, [
    getBillingCancelledAppointmentsListQueryKey(), getBillingInvoicesListQueryKey(),
  ]);
  return {
    rows: list.data?.data.results ?? [],
    paging: paging(list.data?.data.count ?? 0),
    isLoading: list.isLoading,
    isError: list.isError,
    writeOff,
  };
}

/** One cancelled visit by uuid — the invoice page's fee line and patient come from it. */
export function useCancelledAppointment(appointment: string) {
  const list = useBillingCancelledAppointmentsList({ appointment }, { query: { enabled: !!appointment } });
  return { row: list.data?.data.results[0], isLoading: list.isLoading, error: list.error };
}
