import { useState } from 'react';
import { isPayableCard } from '../utils/billing-labels';
import { keepPreviousData } from '@tanstack/react-query';
import { useInvalidatingMutation } from '../../../../hooks/use-invalidating-mutation';
import {
  getPatientPortalBillingAccountStatementRetrieveQueryKey,
  getPatientPortalBillingPaymentsListQueryKey,
  getPatientPortalBillingStatementsListQueryKey,
  usePatientPortalBillingAccountStatementRetrieve,
  usePatientPortalBillingPaymentsList,
  usePatientPortalBillingStatementsList,
  usePatientPortalBillingStatementsPayCreate,
  usePatientPortalBillingStatementsRetrieve,
} from '../../../../sdk/patient-portal-billing';
import {
  getPatientPortalProfileCardsListQueryKey,
  usePatientPortalProfileCardsDestroy,
  usePatientPortalProfileCardsList,
} from '../../../../sdk/patient-portal-profile';
import type { InvoiceStripePayment } from '../../../../sdk/schemas';
import { useActivePatientUuid } from '../../hooks/use-portal-charts';
import { useStripeCard } from '../../profile/hooks/use-patient-profile';

/**
 * One paged list's page and size, anchored to the record: a guarantor on page 3 of their own statements who
 * switches to a child's lands on page 1, not an empty page 3 (pattern: `use-portal-documents`).
 */
function usePage() {
  const activeUuid = useActivePatientUuid();
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const signature = `${activeUuid ?? ''}|${rowsPerPage}`;
  const [anchor, setAnchor] = useState({ signature, index: 0 });
  const page = anchor.signature === signature ? anchor.index : 0;
  return { page, rowsPerPage, setRowsPerPage, goToPage: (index: number) => setAnchor({ signature, index }) };
}

/**
 * The Billing screen's data: the record's statements (its invoices) and payment history, each paged on the
 * server, newest first — no `ordering`. No identifier in any call; the record comes from the session / switcher.
 */
export function usePortalStatements() {
  const paging = usePage();
  const query = usePatientPortalBillingStatementsList(
    { page: paging.page + 1, page_size: paging.rowsPerPage },
    { query: { placeholderData: keepPreviousData } },
  );
  return { ...paging, rows: query.data?.data.results ?? [], count: query.data?.data.count ?? 0, isLoading: query.isLoading, isError: query.isError };
}

export function usePortalPayments() {
  const paging = usePage();
  const query = usePatientPortalBillingPaymentsList(
    { page: paging.page + 1, page_size: paging.rowsPerPage },
    { query: { placeholderData: keepPreviousData } },
  );
  return { ...paging, rows: query.data?.data.results ?? [], count: query.data?.data.count ?? 0, isLoading: query.isLoading, isError: query.isError };
}

/** The account's totals for Billing's tiles (KAN-1657) — the same ledger the combined statement prints. */
export function usePortalAccountSummary() {
  const query = usePatientPortalBillingAccountStatementRetrieve();
  return { summary: query.data?.status === 200 ? query.data.data.summary : null, isLoading: query.isLoading };
}

/** The statement Collect Payment pays: its balance, lines and the payments already on it. */
export function usePortalStatement(uuid: string) {
  const query = usePatientPortalBillingStatementsRetrieve(uuid);
  return { invoice: query.data?.status === 200 ? query.data.data : null, isLoading: query.isLoading, isError: query.isError };
}

/**
 * Collect Payment's cards and its writes: the record's saved cards (only those saved with Stripe can be
 * charged), Add Card through Stripe's own card field, Remove (detached at Stripe too), and the charge itself.
 * A charge refreshes the statement, the lists and the payment history; a card write refreshes the cards.
 */
export function usePortalCollect() {
  const cards = usePatientPortalProfileCardsList();
  const stripeCard = useStripeCard();
  const remove = useInvalidatingMutation(usePatientPortalProfileCardsDestroy, getPatientPortalProfileCardsListQueryKey());
  const pay = useInvalidatingMutation(usePatientPortalBillingStatementsPayCreate, [
    getPatientPortalBillingStatementsListQueryKey(), getPatientPortalBillingPaymentsListQueryKey(),
    getPatientPortalBillingAccountStatementRetrieveQueryKey(),
  ]);
  return {
    // Inactive cards are not offered for payment.
    cards: cards.data?.status === 200 ? cards.data.data.filter(isPayableCard) : [],
    cardsLoading: cards.isLoading,
    startCardSetup: stripeCard.startSetup,
    saveCard: stripeCard.save,
    removeCard: (cardUuid: string) => remove.mutateAsync({ cardUuid }),
    removingCard: remove.isPending,
    pay: async (uuid: string, data: InvoiceStripePayment) => (await pay.mutateAsync({ uuid, data })).data,
  };
}
