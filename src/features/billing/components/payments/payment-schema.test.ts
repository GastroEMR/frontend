import { describe, expect, it } from 'vitest';
import { msg } from '../../../../lib/field-schemas';
import { formatMoney } from '../../../../lib/formatters';
import { PatientPaymentMethodEnum, PaymentReasonEnum } from '../../../../sdk/schemas';
import {
  allocationModeOf, initialCard, newPayment, paymentParts, walletSplits, sharedReason, splitTotal, NO_CARD, PAYMENT_METHOD_LABEL, PAYMENT_REASON_LABEL, paymentSchema, REASON_OF_INVOICE_TYPE, VISIT_DUE_REASONS, DEFAULT_VISIT_REASON, reasonSchema, toPaymentCreate, toStripePayment,
  type PaymentFormValues,
} from './payment-schema';

const valid = (patch: Partial<PaymentFormValues> = {}): PaymentFormValues => ({ ...newPayment('50.00'), method: 'cash', reason: 'copay', ...patch });
const messages = (values: PaymentFormValues, balance?: number) => {
  const result = paymentSchema(balance).safeParse(values);
  return result.success ? [] : result.error.issues.map((issue) => issue.message);
};

describe('paymentSchema — method', () => {
  it('starts with no method picked and asks for one, except when the wallet alone pays', () => {
    expect(newPayment().method).toBe('');
    expect(messages(valid({ method: '' }), 50)).toEqual([msg.select('Payment Method')]);
    expect(paymentSchema(20, 15).safeParse({ ...newPayment(''), useWallet: true, walletAmount: '10.00' }).success).toBe(true);
  });
});

describe('paymentParts', () => {
  it('splits what is paid between the wallet and the method', () => {
    expect(paymentParts(valid({ amount: '5.00' }))).toEqual({ wallet: 0, method: 5 });
    // Payment Amount is all that is paid: the wallet takes its part, cash / card / check the rest.
    expect(paymentParts(valid({ amount: '5.00', useWallet: true, walletAmount: '2.50' }))).toEqual({ wallet: 2.5, method: 2.5 });
    expect(paymentParts(valid({ amount: '10.00', useWallet: true, walletAmount: '10.00' }))).toEqual({ wallet: 10, method: 0 });
    expect(paymentParts(valid({ amount: '', useWallet: true, walletAmount: '2.50' }))).toEqual({ wallet: 2.5, method: 0 });
    // Picked invoices from the wallet: the amount is their sum, all of it from the wallet.
    const splits = [{ invoice: 'a', on: true, amount: '3.00', balance: '3.00' }];
    expect(paymentParts(valid({ amount: '3.00', splits, useWallet: true, walletAmount: '3.00' }))).toEqual({ wallet: 3, method: 0 });
  });
});

describe('paymentSchema — Stripe', () => {
  it('needs no reason (the server takes it from the invoice) but every other method does', () => {
    // A card payment asks for its reason too, like a cash one.
    expect(messages(valid({ method: 'stripe', reason: '', card: 'c1' }), 50)).toEqual([msg.select('Payment Reason')]);
    expect(messages(valid({ method: 'stripe', reason: 'copay', card: 'c1' }), 50)).toEqual([]);
    expect(messages(valid({ method: 'cash', reason: '' }), 50)).toContain(msg.select('Payment Reason'));
  });

  it("refuses less than Stripe's $0.50 minimum", () => {
    expect(messages(valid({ method: 'stripe', amount: '0.49' }), 50)).toContain(msg.min('Amount', formatMoney(0.5, { symbol: true })));
  });

  it('sends the saved card only when one is picked', () => {
    expect(toStripePayment(valid({ method: 'stripe', card: '' }))).toEqual({ amount: '50.00', card: null, reason: 'copay' });
    expect(toStripePayment(valid({ method: 'stripe', card: 'c1' }))).toEqual({ amount: '50.00', card: 'c1', reason: 'copay' });
  });

  it('starts on the default card, else the only usable one, and never guesses among several', () => {
    const card = (uuid: string, is_default = false, chargeable = true) => ({ uuid, is_default, chargeable });
    const usable = (c: { chargeable: boolean }) => c.chargeable;
    expect(initialCard([card('a'), card('b', true)], usable)).toBe('b'); // A: the default
    expect(initialCard([card('a')], usable)).toBe('a'); // the only card
    expect(initialCard([card('a'), card('b')], usable)).toBe(NO_CARD); // D: several, no default — the desk picks
    expect(initialCard([card('a', true, false), card('b')], usable)).toBe('b'); // the default cannot be charged; one can
    expect(initialCard([], usable)).toBe(NO_CARD); // C: none saved — the desk adds one first
    expect(initialCard([card('a', true, false)], usable)).toBe(NO_CARD);
  });

  it('asks for a card when none is picked, and never sends the placeholder', () => {
    // No card picked against an invoice is valid: the patient pays on Stripe's own page.
    expect(messages(valid({ method: 'stripe', card: NO_CARD }), 50)).toEqual([]);
    expect(toStripePayment(valid({ method: 'stripe', card: NO_CARD }))).toEqual({ amount: '50.00', card: null, reason: 'copay' });
    expect(toPaymentCreate(valid({ method: 'card', card: NO_CARD }), 'p1').card).toBeNull();
  });
});

describe('paymentSchema', () => {
  it('accepts an amount up to the invoice balance', () => {
    expect(messages(valid(), 50)).toEqual([]);
  });

  it('refuses more than the invoice balance', () => {
    expect(messages(valid({ amount: '50.01' }), 50)).toContain(msg.max('Amount', formatMoney(50, { symbol: true })));
  });

  it('takes any amount without an invoice (the rest is credit)', () => {
    expect(messages(valid({ amount: '5000' }))).toEqual([]);
  });

  it('refuses zero and a malformed amount', () => {
    expect(messages(valid({ amount: '0' }))).toContain(msg.min('Amount', formatMoney(0.01, { symbol: true })));
    expect(messages(valid({ amount: '1.234' }))).toContain(msg.invalid('Amount'));
    expect(messages(valid({ amount: '-5' }))).toEqual([msg.min('Amount', formatMoney(0.01, { symbol: true }))]);
    expect(messages(valid({ amount: '' }))).toContain(msg.required('Amount'));
  });

  it('needs a reason, and a cheque number and date on a cheque', () => {
    expect(messages(valid({ reason: '' }))).toContain(msg.select('Payment Reason'));
    expect(messages(valid({ method: 'check' }))).toEqual(expect.arrayContaining([msg.required('Cheque No.'), msg.required('Cheque Date')]));
    expect(messages(valid({ method: 'check', reference: '1042', checkDate: '2026-11-05' }))).toEqual([]);
  });
});

describe('toPaymentCreate', () => {
  it('names the invoice and drops another method\'s card / reference', () => {
    const body = toPaymentCreate(valid({ card: 'card-uuid', reference: 'AUTH1' }), 'patient-uuid', 'invoice-uuid');
    expect(body).toMatchObject({ patient: 'patient-uuid', amount: '50.00', method: 'cash', reference: '', card: null, check_date: null, invoices: ['invoice-uuid'] });
    expect(toPaymentCreate(valid({ method: 'check', reference: '1042', checkDate: '2026-11-05' }), 'p1').check_date).toBe('2026-11-05');
  });

  it('sends the card and auth code on a card payment, and no invoices without one', () => {
    const body = toPaymentCreate(valid({ method: 'card', card: 'card-uuid', reference: 'AUTH1' }), 'patient-uuid');
    expect(body).toMatchObject({ card: 'card-uuid', reference: 'AUTH1' });
    expect(body).not.toHaveProperty('invoices');
  });
});

describe('labels', () => {
  it.each(Object.values(PatientPaymentMethodEnum))('labels method %s', (method) => expect(PAYMENT_METHOD_LABEL[method]).toBeTruthy());
  it.each(Object.values(PaymentReasonEnum))('labels reason %s', (reason) => expect(PAYMENT_REASON_LABEL[reason]).toBeTruthy());
});

describe('reasonSchema', () => {
  it('needs the reason', () => {
    const result = reasonSchema('Reason').safeParse({ reason: '  ' });
    expect(result.success ? [] : result.error.issues.map((i) => i.message)).toContain(msg.required('Reason'));
  });
});

describe("a visit's check-in payment reason", () => {
  it('is picked from Patient Responsibility (the start), Copay, Co-insurance and Deductible', () => {
    expect(VISIT_DUE_REASONS.map((reason) => PAYMENT_REASON_LABEL[reason])).toEqual(['Patient Responsibility', 'Copay', 'Co-insurance', 'Deductible']);
    expect(DEFAULT_VISIT_REASON).toBe('patient_responsibility');
  });
});

describe('REASON_OF_INVOICE_TYPE', () => {
  it('records a payment on a share or balance invoice as Outstanding Balance, never Copay, and leaves unmapped types to the desk', () => {
    // QA rework: the share an ERA left is paid, and printed, as Patient Responsibility — not "Outstanding".
    expect(REASON_OF_INVOICE_TYPE.patient_responsibility).toBe('patient_responsibility');
    expect(PAYMENT_REASON_LABEL.patient_responsibility).toBe('Patient Responsibility');
    expect(REASON_OF_INVOICE_TYPE.outstanding_balance).toBe('outstanding_balance');
    expect(REASON_OF_INVOICE_TYPE.self_pay).toBe('self_pay');
    expect(REASON_OF_INVOICE_TYPE.cancellation_fee).toBe('cancellation_fee');
    expect(REASON_OF_INVOICE_TYPE.add_on).toBeUndefined();
  });
});

describe('paying picked invoices', () => {
  const split = (invoice: string, amount: string, on = true, balance = '100.00') => ({ invoice, on, amount, balance });

  it('needs an invoice ticked, and an amount on each within its balance', () => {
    const none = paymentSchema().safeParse(valid({ splits: [split('a', '', false)] }));
    expect(none.error?.issues.map((i) => i.message)).toContain(msg.select('Invoice'));
    const over = paymentSchema().safeParse(valid({ splits: [split('a', '120.00'), split('b', '')] }));
    expect(over.error?.issues.map((i) => [i.path.join('.'), i.message])).toEqual([
      ['splits.0.amount', msg.max('Amount to Pay', '$100.00')],
      ['splits.1.amount', msg.required('Amount to Pay')],
    ]);
    expect(paymentSchema().safeParse(valid({ splits: [split('a', '50.00'), split('b', '', false)] })).success).toBe(true);
  });

  it('refuses a negative amount rather than paying it as positive (KAN-2569)', () => {
    const issues = (amount: string) => paymentSchema().safeParse(valid({ splits: [split('a', amount)] })).error?.issues.map((i) => i.message);
    const positive = ['Amount to Pay must be greater than 0.'];
    for (const amount of ['-', '-5', '-12.50', '-0', '--5', '5-', '0']) expect(issues(amount)).toEqual(positive);
    expect(splitTotal([split('a', '-5')])).toBe('');
  });

  it('takes the reason the picked invoices share, else leaves it to the desk', () => {
    expect(sharedReason(['self_pay'])).toBe('self_pay');
    expect(sharedReason(['patient_responsibility', 'patient_responsibility'])).toBe('patient_responsibility');
    expect(sharedReason(['outstanding_balance', 'outstanding_balance'])).toBe('outstanding_balance');
    expect(sharedReason(['outstanding_balance', 'patient_responsibility'])).toBeUndefined(); // two reasons: the desk picks
    expect(sharedReason(['self_pay', 'cancellation_fee'])).toBeUndefined();
    expect(sharedReason(['self_pay', 'add_on'])).toBeUndefined();
    expect(sharedReason([])).toBeUndefined();
  });

  it('adds the ticked amounts up and sends them as allocations', () => {
    const splits = [split('a', '0.10'), split('b', '0.20'), split('c', '9.00', false)];
    expect(splitTotal(splits)).toBe('0.30');
    expect(splitTotal([split('a', '', false)])).toBe('');
    const body = toPaymentCreate(valid({ amount: '0.30', splits }), 'p1');
    expect(body.allocations).toEqual([{ invoice: 'a', amount: '0.10' }, { invoice: 'b', amount: '0.20' }]);
    expect(toPaymentCreate(valid(), 'p1').allocations).toBeUndefined();
  });
});

describe('paying from the wallet', () => {
  const split = (invoice: string, amount: string) => ({ invoice, on: true, amount, balance: amount });
  const wallet = (walletAmount: string, balance: number) => {
    const values = { ...newPayment('30.00'), useWallet: true, walletAmount, splits: [split('a', '10.00'), split('b', '20.00')] };
    const result = paymentSchema(undefined, balance).safeParse(values);
    return result.success ? [] : result.error.issues.map((issue) => issue.message);
  };

  it('takes at most what the wallet holds', () => {
    expect(wallet('30.00', 30)).toEqual([]);
    expect(wallet('30.00', 25)).toEqual([msg.max('Amount from Wallet', formatMoney(25, { symbol: true }))]);
  });

  it('refuses more than the ticked invoices ask for, and a blank or zero amount', () => {
    expect(wallet('30.01', 100)).toEqual([msg.max('Amount from Wallet', formatMoney(30, { symbol: true }))]);
    expect(wallet('', 100)).toEqual([msg.required('Amount from Wallet')]);
    expect(wallet('0', 100)).toEqual([msg.greaterThan('Amount from Wallet', 0)]);
  });

  it('spreads the amount over the ticked invoices in order, each up to what was typed on it', () => {
    const rows = [split('a', '10.00'), split('b', '20.00')];
    expect(walletSplits(rows, '15.00')).toEqual([{ invoice: 'a', amount: '10.00' }, { invoice: 'b', amount: '5.00' }]);
    expect(walletSplits(rows, '10.00')).toEqual([{ invoice: 'a', amount: '10.00' }]);
  });

  it('on one invoice takes the wallet out of the Payment Amount and caps it at the balance', () => {
    // Invoice of 20, wallet of 15.
    const invoice = (walletAmount: string, amount: string, method = 'cash') => {
      const result = paymentSchema(20, 15).safeParse({ ...newPayment(amount), method, reason: 'self_pay', useWallet: true, walletAmount });
      return result.success ? [] : result.error.issues.map((issue) => issue.message);
    };
    expect(invoice('15.00', '')).toEqual([]); // the wallet alone, the rest stays open
    expect(invoice('15.00', '20.00')).toEqual([]); // 15 from the wallet, 5 by cash
    expect(invoice('10.00', '10.00', '')).toEqual([]); // the wallet covers it all: no method needed
    expect(invoice('5.00', '10.00', '')).toEqual([msg.select('Payment Method')]); // 5 left for cash / card / check
    expect(invoice('5.00', '20.01')).toEqual([msg.max('Amount', formatMoney(20, { symbol: true }))]);
    expect(invoice('12.00', '10.00')).toEqual([msg.max('Amount from Wallet', formatMoney(10, { symbol: true }))]); // more than paid now
    expect(invoice('15.01', '')).toEqual([msg.max('Amount from Wallet', formatMoney(15, { symbol: true }))]);
    expect(paymentSchema(10, 15).safeParse({ ...newPayment(''), useWallet: true, walletAmount: '12.00' }).success).toBe(false); // above the invoice
  });

  it('shows Wallet in the history for money applied from the wallet', () => {
    const payment = { method: 'cash' as const, reference: '' };
    expect(allocationModeOf({ payment, from_credit: true })).toBe('Wallet');
    expect(allocationModeOf({ payment })).toBe('Cash');
  });
});
