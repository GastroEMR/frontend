/**
 * Stripe.js, loaded once from Stripe's own host (it must be — Stripe does not
 * allow bundling it). Only the few calls the card field and 3-D Secure use are typed here.
 */

export interface StripeCardElement {
  mount: (el: HTMLElement) => void;
  destroy: () => void;
  on: (event: 'change', handler: (e: { complete: boolean; error?: { message: string } }) => void) => void;
}

export interface StripeJs {
  elements: () => { create: (type: 'card', options?: Record<string, unknown>) => StripeCardElement };
  confirmCardSetup: (
    clientSecret: string,
    data: { payment_method: { card: StripeCardElement; billing_details?: { name?: string } } },
  ) => Promise<{ setupIntent?: { id: string; status: string }; error?: { message?: string } }>;
  /** 3-D Secure for a saved card's payment: Stripe shows the bank's challenge and settles the PaymentIntent. */
  confirmCardPayment: (
    clientSecret: string,
  ) => Promise<{ paymentIntent?: { id: string; status: string }; error?: { message?: string } }>;
}

declare global {
  interface Window { Stripe?: (publishableKey: string) => StripeJs }
}

const SRC = 'https://js.stripe.com/v3/';
let script: Promise<void> | null = null;

/** Stripe.js for `publishableKey`; rejects when the script cannot load (offline, blocked). */
export function loadStripe(publishableKey: string): Promise<StripeJs> {
  script ??= new Promise<void>((resolve, reject) => {
    if (window.Stripe) return resolve();
    const tag = document.createElement('script');
    tag.src = SRC;
    tag.async = true;
    tag.onload = () => resolve();
    tag.onerror = () => { script = null; reject(new Error('Stripe could not be loaded. Check the connection and try again.')); };
    document.head.appendChild(tag);
  });
  return script.then(() => window.Stripe!(publishableKey));
}
