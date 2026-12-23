import { useCallback, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { isForbidden } from '../../../api/error-message';
import { useBillingAppointmentsCopayPaymentCreate, useBillingPaymentsRetrieve } from '../../../sdk/billing-payments';
import { useBillingInvoicesStripeCreate } from '../../../sdk/billing-invoices';
import { usePatientsPaymentCardsList } from '../../../sdk/patients';
import { useIntegrationsStripePaymentsRetrieve } from '../../../sdk/payments';
import { keepPolling, POLL_MS } from '../components/test-payment/test-payment-data';

/**
 * Refreshes every billing read. Money moving on one invoice changes the
 * invoice list, its detail, the patient's collection row and account, AR and
 * the claim's Collected strip at once — so every `/api/billing/` query is
 * stale, not one key.
 */
export function useBillingRefresh() {
  const queryClient = useQueryClient();
  return useCallback(
    () => void queryClient.invalidateQueries({ predicate: (query) => String(query.queryKey[0]).startsWith('/api/billing/') }),
    [queryClient],
  );
}

/**
 * Pay an invoice through Stripe: a saved card is charged now (the receipt is in
 * the answer), else the answer's `checkout_url` is Stripe's page to send the
 * browser to. Either way the ledger moves only once Stripe confirms.
 */
export function useStripeInvoicePayment() {
  const refresh = useBillingRefresh();
  return useBillingInvoicesStripeCreate({ mutation: { onSuccess: refresh } });
}

/** A visit's copay by card through Stripe (`appointments/<uuid>/copay-payment/`): the server works out the amount due. */
export function useStripeCopayPayment() {
  const refresh = useBillingRefresh();
  return useBillingAppointmentsCopayPaymentCreate({ mutation: { onSuccess: refresh } });
}

/**
 * The Stripe payment a Checkout came back from, polled until Stripe settles it
 * (`keepPolling`): the `?checkout=` in the return URL proves nothing.
 */
export function useStripePaymentStatus(uuid: string | null) {
  const [startedAt] = useState(() => Date.now());
  const query = useIntegrationsStripePaymentsRetrieve(uuid ?? '', {
    query: {
      enabled: !!uuid,
      refetchInterval: (q) => (keepPolling(q.state.data?.data.status, startedAt, Date.now()) ? POLL_MS : false),
    },
  });
  return { status: query.data?.data.status, isError: query.isError };
}

/** One payment — the receipt. */
export function useReceipt(uuid: string | null) {
  const query = useBillingPaymentsRetrieve(uuid ?? '', { query: { enabled: !!uuid } });
  return { payment: query.data?.data, isLoading: query.isLoading, isError: query.isError };
}

/** The patient's saved cards (reference only — the terminal takes the card). */
export function usePatientCards(patientUuid: string) {
  const query = usePatientsPaymentCardsList(patientUuid, { page_size: 50 }, { query: { enabled: !!patientUuid } });
  const cards = (query.data?.data.results ?? []).filter((card) => card.status !== 'Inactive');
  return {
    /** The active cards themselves, default first — Collect Payment draws each as a card. */
    cards: [...cards].sort((a, b) => Number(!!b.is_default) - Number(!!a.is_default)),
    options: cards.map((card) => ({ code: card.uuid, label: `${card.brand || 'Card'} •••• ${card.last_four}` })),
    /** Cards saved through Stripe — the only ones Stripe can charge without the payer present. */
    stripeOptions: cards.filter((card) => card.chargeable).map((card) => ({ code: card.uuid, label: `${card.brand || 'Card'} •••• ${card.last_four}` })),
    isLoading: query.isLoading,
    denied: isForbidden(query.error),
  };
}
