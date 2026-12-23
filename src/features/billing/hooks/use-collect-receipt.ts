import { useMutation, useQuery } from '@tanstack/react-query';
import { mutator } from '../../../api/sdk-mutator';
import type { Payment, PaymentAllocation, PaymentCreate } from '../../../sdk/schemas';
import { useBillingRefresh } from './use-payments';

/*
 * Collect Payment's one receipt: `POST /api/billing/collect-payment/` and `GET /api/billing/receipts/<uuid>/`.
 * TODO(sdk:gen): typed here until the SDK has `PaymentReceipt`, `useBillingCollectionsCreate` and
 * `useBillingReceiptsRetrieve` — then swap these for the generated ones.
 */

/** An invoice the wallet paid on this receipt, with the earlier payment the money came from. */
export type ReceiptWalletLine = PaymentAllocation & {
  from_credit: boolean;
  source_receipt: string;
  source_method: string;
  source_date: string;
};

/** One Collect Payment: the wallet part and the money taken now, either or both, on one receipt. */
export interface CollectionReceipt {
  uuid: string;
  receipt_number: string | null;
  created_at: string;
  patient: Payment['patient'];
  collected_by: string;
  wallet_amount: string;
  payment_amount: string;
  total: string;
  /** The patient's wallet once this collection was done. */
  wallet_after: string;
  wallet_lines: ReceiptWalletLine[];
  payment: Payment | null;
}

/** What Collect Payment sends: the wallet on each invoice first, then the money taken now. */
export interface CollectionCreate {
  patient: string;
  wallet: { invoice: string; amount: string }[];
  payment: PaymentCreate | null;
}

const RECEIPTS = '/api/billing/receipts/';

/** Collect Payment in one call (all or nothing); every billing read refreshes after. */
export function useCollect() {
  const refresh = useBillingRefresh();
  return useMutation({
    mutationFn: (body: CollectionCreate) => mutator<{ data: CollectionReceipt }>('/api/billing/collect-payment/', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
    }),
    onSuccess: refresh,
  });
}

/** One Collect Payment's receipt. */
export function useCollectionReceipt(uuid: string | null) {
  const query = useQuery({
    queryKey: [`${RECEIPTS}${uuid}/`],
    queryFn: ({ signal }) => mutator<{ data: CollectionReceipt }>(`${RECEIPTS}${uuid}/`, { signal }),
    enabled: !!uuid,
  });
  return { receipt: query.data?.data, isLoading: query.isLoading, isError: query.isError };
}
