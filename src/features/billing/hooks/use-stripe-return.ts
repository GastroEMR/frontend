import { useEffect, useRef } from 'react';
import type { SetURLSearchParams } from 'react-router-dom';
import { useIntegrationsStripePaymentsCancelCreate } from '../../../sdk/payments';
import { useBillingRefresh, useStripePaymentStatus } from './use-payments';

const RETURN_PARAMS = ['stripe_payment', 'checkout', 'invoice'];

/**
 * Coming back to the Invoice tab from Stripe Checkout
 * (`?tab=invoice&invoice=<uuid>&stripe_payment=<uuid>&checkout=success|cancelled`).
 * The return URL proves nothing: a success is waited on until Stripe confirms it
 * (the ledger is posted then, by the server), and opens that invoice's receipt; a
 * cancel closes the Checkout at Stripe so it can no longer be paid. Either way the
 * params are dropped, so a reload does not replay it.
 */
export function useStripeReturn(
  params: URLSearchParams,
  setParams: SetURLSearchParams,
  { success, error, onPaid }: { success: (message: string) => void; error: (message: string) => void; onPaid: (invoice: string) => void },
) {
  const payment = params.get('stripe_payment');
  const outcome = params.get('checkout');
  const invoice = params.get('invoice');
  const { status } = useStripePaymentStatus(payment && outcome === 'success' ? payment : null);
  const cancel = useIntegrationsStripePaymentsCancelCreate();
  const refresh = useBillingRefresh();
  const handled = useRef<string | null>(null);

  useEffect(() => {
    if (!payment || handled.current === payment) return;
    const done = () => {
      handled.current = payment;
      setParams((prev) => { RETURN_PARAMS.forEach((key) => prev.delete(key)); return prev; }, { replace: true });
    };
    if (outcome === 'cancelled') {
      cancel.mutate({ uuid: payment });
      error('Stripe payment cancelled — nothing was charged.');
      done();
    } else if (status === 'paid') {
      refresh();
      success('Payment received through Stripe — the receipt is ready.');
      if (invoice) onPaid(invoice);
      done();
    } else if (status === 'failed' || status === 'cancelled') {
      error('Stripe did not take the payment. Nothing was charged.');
      done();
    }
  }, [payment, outcome, status, invoice, cancel, error, success, onPaid, refresh, setParams]);

  return { confirming: Boolean(payment) && outcome === 'success' && (status === undefined || status === 'pending') };
}
