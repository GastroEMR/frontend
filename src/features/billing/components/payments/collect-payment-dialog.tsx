import { useEffect, useRef, useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Box, InputAdornment, Skeleton, Typography } from '@mui/material';
import {
  CardCarousel, ConfirmationPopUp, CustomButton, CustomCheckbox, CustomDialog, CustomLabel, LookupDeniedHint, MaterialSymbol, compactDialogBodySx, compactDialogFooterSx, compactDialogSx,
  type MaterialSymbolName,
} from '../../../../components/common';
import { RHFDatePicker, RHFInput, RHFSelect, RHFTextArea } from '../../../../components/common/rhf-wrappers';
import { ApiError } from '../../../../api/client';
import { loadStripe } from '../../../../lib/stripe-js';
import StripeCardDialog from '../../../patients/components/patient-chart-components/stripe-card-dialog';
import { usePatientPaymentCards } from '../../../patients/hooks/use-patient-payment-cards';
import { formatDate, formatMoney } from '../../../../lib/formatters';
import type { InvoiceTypeEnum, PatientPaymentCard } from '../../../../sdk/schemas';
import { palette } from '../../../../theme/palette';
import PermissionGate from '../../../auth/components/permission-gate';
import { useCollect, type CollectionReceipt } from '../../hooks/use-collect-receipt';
import { useCollectionAccount } from '../../hooks/use-collections';
import { useInvoiceActions, useInvoiceDetail } from '../../hooks/use-invoices';
import { usePatientCards, useStripeCopayPayment, useStripeInvoicePayment } from '../../hooks/use-payments';
import { apiMessage, isMoney, linkTextSx, money } from '../billing-format';
import {
  activeDotSx, brandSx, cardChipSx, cardNumberSx, cardRailSx, cardTileSx, dotSx, methodSx, miniHeadSx, miniRowSx, miniTableSx, panelSubSx, panelSx, panelTitleSx,
  topGridSx,
} from './collect-payment-styles';
import InvoicePicker from './invoice-picker';
import { heldTotal, heldVisitText, type HeldVisit } from './held-visits';
import {
  allocationAt, allocationModeOf, DEFAULT_VISIT_REASON, initialCard, methodAmount, newPayment, NO_CARD, paymentParts, sharedReason, splitTotal, PAYMENT_REASON_LABEL, paymentSchema, REASON_OF_INVOICE_TYPE, REFERENCE_LABEL,
  toPaymentCreate, toStripePayment, VISIT_DUE_REASONS, walletSplits, type PaymentFormValues, type VisitDueReason,
} from './payment-schema';

const REASONS = Object.entries(PAYMENT_REASON_LABEL).map(([value, label]) => ({ value, label }));
/** A visit's check-in payment is one of these, picked by the desk (the API's `VISIT_DUE_REASONS`). */
const VISIT_REASONS = VISIT_DUE_REASONS.map((value) => ({ value, label: PAYMENT_REASON_LABEL[value] }));
/** The three ways to pay; Card is Stripe against an invoice, the card terminal without one. */
const METHODS: { key: 'cash' | 'card' | 'check'; label: string; icon: MaterialSymbolName }[] = [
  { key: 'cash', label: 'Cash Payment', icon: 'payments' },
  { key: 'card', label: 'Card Payment', icon: 'sell' },
  { key: 'check', label: 'Check Payment', icon: 'description' },
];
const BRAND_COLOR: Record<string, string> = {
  Visa: palette.informative['70'], Mastercard: palette.negative.main, Amex: palette.informative['50'], Discover: palette.warning['70'],
};

interface CollectPaymentProps {
  onClose: () => void;
  patient: { uuid: string; name: string; mrn: string };
  /** Collect against this invoice (amount capped at its balance); without it the API pays oldest first and keeps the rest as credit. */
  invoice?: { uuid: string; invoice_number: string | null; balance: string; invoice_type: InvoiceTypeEnum };
  /**
   * A visit's amount due at check-in (Appointment Details): the amount starts at `due` (the eligibility copay less what
   * was paid), the desk picks the reason (Patient Responsibility, Copay, Co-insurance or Deductible) and the payment is
   * on the visit; Card goes through Stripe for what is due on the visit.
   */
  visit?: { appointment: string; due: string };
  /**
   * Patient Collection's Record Payment: the patient's open invoices are listed, the desk ticks the ones being paid
   * and types the amount on each; the payment is their sum. Not with `invoice` or `visit`.
   */
  pickInvoices?: boolean;
  /** Patient Collection's row: the balance shown until (or if) the account cannot be read. */
  owed?: { total: string; clinic: string; asc: string };
  /** Collected (the wallet, the money taken now, or both) — the one receipt for it. */
  onPaid?: (receipt: CollectionReceipt) => void;
  /** A payment request was emailed — the API's sentence. */
  onSent?: (message: string) => void;
  /** A saved card was charged through Stripe — the receipt's uuid (null if Stripe has not confirmed it yet). */
  onStripePaid?: (receiptUuid: string | null) => void;
}

/**
 * Collect Payment (W11): Cash, Card or Check, each opening its own fields. Against
 * an invoice Card goes through Stripe — the picked saved card is charged now (paid
 * on Stripe's success, after 3-D Secure here when the bank asks), or with none
 * picked Stripe Checkout takes the card. Without an invoice (Record Payment) Card
 * records the terminal's payment. Check takes its number and date. Send Request
 * emails the patient instead and moves no money. From Patient Collection
 * (`pickInvoices`) the desk ticks the invoices and types the amount on each.
 */
export default function CollectPaymentDialog({ onClose, patient, invoice, visit, pickInvoices = false, owed, onPaid, onSent, onStripePaid }: CollectPaymentProps) {
  const account = useCollectionAccount(pickInvoices ? patient.uuid : null);
  const charges = account.account?.charges;
  // The patient's wallet: everything paid and not applied, a check-in copay included. A copay still held for its visit
  // (claim not posted, visit not cancelled / no-show) pays only that visit's invoice, so Patient Collection spends the
  // rest; the desk pays a held copay's own invoice from its Collect Payment. The API enforces the same cap.
  // TODO(sdk:gen): `held_credit` / `held_visits` are typed here until the SDK has them.
  const heldAccount = account.account as { held_credit?: string; held_visits?: HeldVisit[] } | undefined;
  const wallet = Math.max(0, Math.round((Number(account.account?.credit ?? 0) - Number(heldAccount?.held_credit ?? 0)) * 100) / 100);
  // The account's own figures once read; the worklist row's meanwhile (or when the account is refused).
  const owing = account.account ?? owed;
  // The invoice as it is now (same query as Balance Summary's), so applying the wallet here moves Balance Due at once;
  // the caller's row is only its balance when the dialog opened.
  const live = useInvoiceDetail(invoice?.uuid ?? null).invoice;
  const balance = invoice ? Number(live?.balance ?? invoice.balance) : visit ? Number(visit.due) : owing ? Number(owing.total) : undefined;
  const collect = useCollect();
  const stripePay = useStripeInvoicePayment();
  const stripeCopay = useStripeCopayPayment();
  const { send } = useInvoiceActions();
  const cards = usePatientCards(patient.uuid);
  // The chart's own card writes: Add Card through Stripe, default, remove (they refresh `cards` too).
  const cardWrites = usePatientPaymentCards(patient.uuid);
  const [addingCard, setAddingCard] = useState(false);
  const [removing, setRemoving] = useState<PatientPaymentCard | null>(null);
  // A card just added, picked once the refreshed list has it.
  const [justAdded, setJustAdded] = useState<string | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const [notes, setNotes] = useState({ internal: false, patient: false });
  // The checked form awaiting the desk's confirmation, and the payment in flight once confirmed.
  const [confirming, setConfirming] = useState<PaymentFormValues | null>(null);
  const [paying, setPaying] = useState(false);
  // One id per attempt to charge a card: a double click or a retried request is charged once (the server's `request_id`).
  const [attempt, setAttempt] = useState(() => crypto.randomUUID());
  // On an invoice the reason follows its type (the server records it that way too), so it is not asked.
  const fixedReason = invoice ? REASON_OF_INVOICE_TYPE[invoice.invoice_type] : undefined;
  // The wallet this dialog can spend: on an invoice, what the API says it may use (copays held for other visits left
  // out); otherwise the wallet less every held copay.
  const walletHeld = invoice ? Number(live?.available_credit ?? 0) : wallet;
  // Why part of the wallet is not spendable here: copays held for other visits until their claims are posted.
  const heldVisits = (invoice ? (live as { held_visits?: HeldVisit[] } | undefined)?.held_visits : heldAccount?.held_visits) ?? [];
  const { control, handleSubmit, setValue, trigger, formState: { isSubmitting, errors } } = useForm<PaymentFormValues>({
    // From Patient Collection the cap is the patient's whole remaining balance (each invoice has its own cap too).
    resolver: zodResolver(paymentSchema(balance, walletHeld)),
    // No method is picked for the desk; the amount starts blank: the desk types what the patient is paying now (the balance is shown beside it).
    // A visit's copay starts at what is due, from the eligibility answer — the desk can still lower it.
    // A visit's payment starts as Patient Responsibility; the desk can pick Copay, Co-insurance or Deductible instead.
    defaultValues: { ...newPayment(), reason: fixedReason ?? (visit ? DEFAULT_VISIT_REASON : ''), ...(visit ? { amount: visit.due } : {}) },
  });
  const [method, card, amount, splits, useWallet, walletAmount] = useWatch({ control, name: ['method', 'card', 'amount', 'splits', 'useWallet', 'walletAmount'] });
  // The invoices as rows to tick, once they are read; again only if the invoices themselves changed.
  const chargeKey = charges?.map((c) => `${c.invoice}:${c.amount}`).join('|') ?? '';
  useEffect(() => {
    if (charges?.length) setValue('splits', charges.map((c) => ({ invoice: c.invoice, on: false, amount: '', balance: c.amount })));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `chargeKey` is the invoices; a refetch of the same ones keeps what was typed
  }, [chargeKey, setValue]);
  // Paying picked invoices: the payment is what was typed on them, added up.
  const splitting = splits.length > 0;
  const picked = splitTotal(splits);
  // A minus typed in Amount to Pay is flagged as it is typed, not only on Collect.
  // Keyed on the amounts themselves so every keystroke re-checks (and clears once the minus is gone).
  const amountsKey = JSON.stringify(splits.map((split) => split.amount));
  const hadMinus = useRef<number[]>([]);
  useEffect(() => {
    const minus = splits.flatMap((split, index) => (split.amount.includes('-') ? [index] : []));
    [...new Set([...minus, ...hadMinus.current])].forEach((index) => trigger(`splits.${index}.amount`));
    hadMinus.current = minus;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `amountsKey` is the typed amounts
  }, [amountsKey, trigger]);
  useEffect(() => {
    if (splitting) setValue('amount', picked);
  }, [splitting, picked, setValue]);
  // Paying from the wallet: Amount from Wallet starts blank, the desk types it; more than the wallet holds (or than
  // the invoices ask for) is refused by the form, not silently cut.
  const walletOn = splitting && useWallet;
  // One invoice paid partly from the wallet: cash / card / check stays on screen for whatever is left.
  const invoiceWallet = Boolean(invoice) && useWallet && walletHeld > 0;
  // No cash / card / check to take: the wallet pays the picked invoices.
  const noMethod = walletOn;
  // One invoice paid partly from the wallet: Payment Amount is all that is paid now, the wallet takes its part and
  // cash / card / check the rest. Nothing left for them (Payment Amount $10, $10 from the wallet — or no amount
  // typed): Cash, Card and Check are greyed out and any one picked is cleared.
  const walletTyped = isMoney(walletAmount) ? Number(walletAmount) : 0;
  const byMethod = methodAmount({ amount, useWallet, walletAmount, splits });
  const walletCovers = invoiceWallet && walletTyped > 0 && (!isMoney(amount) || Number(byMethod) <= 0);
  useEffect(() => {
    if (walletCovers) setValue('method', '', { shouldValidate: false });
  }, [walletCovers, setValue]);
  // The reason follows the ticked invoices' types when they agree; when they differ the desk selects it.
  const tickedTypes = (charges ?? []).filter((c) => splits.some((split) => split.on && split.invoice === c.invoice)).map((c) => c.invoice_type);
  const pickedReason = sharedReason(tickedTypes);
  useEffect(() => {
    if (pickedReason) setValue('reason', pickedReason, { shouldValidate: true });
  }, [pickedReason, setValue]);
  const reasonHint = visit ? 'Recorded against this visit and counted toward what is due on it.'
    : fixedReason || pickedReason ? 'Set by the invoice type.'
    : tickedTypes.length > 1 ? 'The selected invoices have different types. Select the reason for this payment.' : null;
  const busy = isSubmitting || paying || send.isPending || collect.isPending;
  const cardPicked = method === 'card' || method === 'stripe';
  const stripe = method === 'stripe';
  // Against an invoice only cards saved through Stripe can be charged; the rest stay on screen, greyed.
  const usable = (c: PatientPaymentCard) => !stripe || c.chargeable;
  // Picking Card starts on the default usable card (or the only one); several with no default, or none, wait for
  // a pick — a new card is added first (Add Card) and then picked.
  const startCard = initialCard(cards.cards, usable);
  const added = justAdded && cards.cards.some((c) => c.uuid === justAdded) ? justAdded : null;
  // Against an invoice nothing is picked for the desk: a card is charged only when someone picks it, else Stripe's
  // own page takes the card. The terminal (no invoice) still starts on the default card.
  useEffect(() => {
    if (cardPicked) setValue('card', added ?? (stripe ? NO_CARD : startCard), { shouldValidate: Boolean(added) });
  }, [cardPicked, stripe, startCard, added, setValue]);
  const checkout = stripe && (!card || card === NO_CARD);
  const copayByCard = Boolean(visit) && stripe;
  useEffect(() => {
    if (copayByCard && visit) setValue('amount', visit.due, { shouldValidate: true });
  }, [copayByCard, visit, setValue]);

  const pickMethod = (key: (typeof METHODS)[number]['key']) => !walletCovers && setValue('method', key === 'card' && (invoice || visit) ? 'stripe' : key, { shouldValidate: Boolean(errors.method) });
  // Only an amount the form accepts (digits, at most two decimals) is shown back: never a rounded one.
  // Paying from the wallet, what is taken from it is what is payable.
  // One invoice partly from the wallet: what cash / card / check takes is the Payment Amount less the wallet's part.
  const typed = walletOn ? walletAmount : invoiceWallet ? byMethod : amount;
  const due = isMoney(typed) && Number(typed) > 0 ? Number(typed) : 0;
  const referenceLabel = method ? REFERENCE_LABEL[method] : null;

  // Collect checks the form, then asks the desk to confirm the split (wallet / cash / card / check) before money moves.
  const submit = handleSubmit((values) => setConfirming(values));
  const confirm = () => {
    const values = confirming;
    // Closed first: Stripe's 3-D Secure challenge must not open under it. The Collect button shows the wait.
    setConfirming(null);
    if (!values) return;
    setPaying(true);
    void pay(values).finally(() => setPaying(false));
  };

  const pay = async (values: PaymentFormValues) => {
    setFailure(null);
    try {
      // The wallet first: on this invoice, or on the ticked invoices in order (Patient Collection, wallet only).
      const wallet = !values.useWallet ? []
        : invoice ? [{ invoice: invoice.uuid, amount: values.walletAmount }] : walletSplits(values.splits, values.walletAmount);
      // The money taken now: what is typed — Patient Collection paying from the wallet takes none.
      const taking = Number(methodAmount(values)) > 0 && !(values.useWallet && !invoice);
      if (taking && values.method === 'stripe' && (invoice || visit)) {
        if (wallet.length) {
          // Stripe confirms the card on its own receipt; the wallet part goes on one now, before the card is charged.
          await collect.mutateAsync({ patient: patient.uuid, wallet, payment: null });
          setValue('useWallet', false); // used: a retry of the card part must not apply it again
        }
        // An invoice's balance, or a visit's copay (the server charges what is due on it).
        const pay = () => (invoice
          ? stripePay.mutateAsync({ uuid: invoice.uuid, data: { ...toStripePayment(values), request_id: attempt } })
          : stripeCopay.mutateAsync({
            uuid: visit!.appointment,
            data: { card: toStripePayment(values).card ?? null, request_id: attempt, reason: values.reason as VisitDueReason },
          }));
        let { data } = await pay();
        if (data.checkout_url) {
          // No card picked: the patient pays on Stripe Checkout; the invoice is paid from Stripe's webhook.
          window.location.assign(data.checkout_url);
          return;
        }
        if (data.client_secret && data.publishable_key) {
          // The bank wants 3-D Secure: Stripe shows its challenge, then the same attempt asks how it ended.
          const js = await loadStripe(data.publishable_key);
          const verified = await js.confirmCardPayment(data.client_secret);
          if (verified.error) {
            setAttempt(crypto.randomUUID());
            setFailure(verified.error.message ?? 'The bank did not verify the card. Try again or use another card.');
            return;
          }
          ({ data } = await pay());
        }
        if (data.status !== 'paid') {
          setFailure('Stripe is still processing this payment. The invoice updates once Stripe confirms it.');
          return;
        }
        onClose();
        onStripePaid?.(data.receipt);
        return;
      }
      // One call, all or nothing: the wallet and the cash / card / check payment on one receipt.
      const { data } = await collect.mutateAsync({
        patient: patient.uuid, wallet,
        payment: taking ? toPaymentCreate(values, patient.uuid, invoice?.uuid, visit?.appointment) : null,
      });
      onClose();
      onPaid?.(data);
    } catch (e) {
      // The server answered (a decline, 3-D Secure): the next try is a new attempt. No answer at all keeps the id,
      // so a retry finds the charge if Stripe did take it.
      if (e instanceof ApiError) setAttempt(crypto.randomUUID());
      setFailure(apiMessage(e));
    }
  };

  const sendRequest = async () => {
    if (!invoice) return;
    setFailure(null);
    try {
      await send.mutateAsync({ uuid: invoice.uuid, data: { kind: 'request' } });
      onClose();
      onSent?.(`Payment request for ${invoice.invoice_number ?? 'the invoice'} sent to ${patient.name}.`);
    } catch (e) {
      // NO_EMAIL / EMAIL_FAILED: the API's sentence, here where it can be acted on.
      setFailure(apiMessage(e));
    }
  };

  const title = invoice ? `Collect Payment — ${invoice.invoice_number ?? 'Invoice'}`
    : visit ? `Collect Patient Responsibility — ${patient.name}` : `Record Payment — ${patient.name}`;
  const methodLabel = checkout ? `Continue to Stripe · ${formatMoney(due, { symbol: true })}`
    : stripe ? `Charge ${formatMoney(due, { symbol: true })}` : `Collect ${formatMoney(due, { symbol: true })}`;
  const fromWallet = isMoney(walletAmount) && Number(walletAmount) > 0 ? Number(walletAmount) : 0;
  const walletLabel = `Pay ${formatMoney(walletOn ? due : fromWallet, { symbol: true })} from Wallet`;
  // An invoice with the wallet ticked: the wallet alone when no amount is typed, else the wallet and then the method.
  const submitLabel = walletOn || walletCovers ? walletLabel : invoiceWallet ? `${walletLabel} + ${methodLabel}` : methodLabel;

  return (
    <CustomDialog open title={title} onClose={() => !busy && onClose()} width={{ xs: '95vw', md: 920 }} sx={compactDialogSx}>
      <Box component="form" noValidate onSubmit={(e) => { e.preventDefault(); void submit(); }}>
        <Box sx={{ ...compactDialogBodySx, display: 'flex', flexDirection: 'column', gap: 2, maxHeight: '72vh', overflowY: 'auto' }}>
          <Box sx={topGridSx}>
            {pickInvoices ? (
              <InvoicePicker
                control={control}
                setValue={setValue}
                charges={charges ?? []}
                loading={account.isLoading}
                denied={account.denied}
                patient={patient}
                error={errors.splits?.root?.message ?? errors.splits?.message}
              />
            ) : (
              <BalanceSummary invoiceUuid={invoice?.uuid} patient={patient} visitCopay={Boolean(visit)} />
            )}
            <Box sx={panelSx(palette.primary['00'])}>
              <Typography sx={{ ...panelTitleSx, mb: 1.5 }}>
                {visit ? 'Patient Responsibility Due' : 'Balance Due'}:{' '}
                <Box component="span" sx={{ color: balance ? palette.negative.main : palette.positive.main }}>
                  {balance !== undefined ? formatMoney(balance, { symbol: true }) : '—'}
                </Box>
              </Typography>
              {pickInvoices && owing && Number(owing.clinic) > 0 && Number(owing.asc) > 0 && (
                <Typography sx={{ ...panelSubSx, mt: -1 }}>
                  Clinic {money(owing.clinic, { symbol: true })} · ASC {money(owing.asc, { symbol: true })}
                </Typography>
              )}
              <CustomLabel label="Payment Amount" isRequired={!invoiceWallet} />
              <RHFInput<PaymentFormValues>
                name="amount"
                control={control}
                placeholder="0.00"
                isDecimal
                allowNegative
                maxDecimals={2}
                bgWhite
                // A visit's copay by card is charged at what is due on the server: the box shows that, locked.
                // Picked invoices: the sum of what was typed on them.
                disableField={copayByCard || splitting}
                InputProps={{ startAdornment: <InputAdornment position="start">$</InputAdornment> }}
              />
              {!noMethod && (
                <Box sx={{ mt: 1.5 }}>
                  <CustomLabel label="Payment Reason" isRequired />
                  <RHFSelect<PaymentFormValues> enableDeselect={false} name="reason" control={control} placeholder="Select" items={visit ? VISIT_REASONS : REASONS} isDisabled={!!fixedReason || !!pickedReason} bgWhite />
                  {reasonHint && <Typography sx={{ fontSize: 12, color: palette.text.secondary, mt: 0.5 }}>{reasonHint}</Typography>}
                </Box>
              )}
              <Typography sx={{ ...panelTitleSx, fontSize: 14, mt: 2, mb: 1 }}>Patient Summary</Typography>
              <Box sx={{ ...miniTableSx, p: 1.5, display: 'grid', gridTemplateColumns: '1fr auto', rowGap: 1, fontSize: 13.5 }}>
                {invoiceWallet && (
                  <><Box>From Wallet</Box><Box sx={{ textAlign: 'right' }}>{formatMoney(fromWallet, { symbol: true })}</Box></>
                )}
                <Box>{invoiceWallet ? 'Cash / Card / Check' : 'Base Amount'}</Box><Box sx={{ textAlign: 'right' }}>{formatMoney(due, { symbol: true })}</Box>
                <Box>Processing Fee</Box><Box sx={{ textAlign: 'right' }}>{formatMoney(0, { symbol: true })}</Box>
                <Box sx={{ gridColumn: '1 / -1', borderTop: `1px solid ${palette.neutral['10']}` }} />
                <Box sx={{ fontWeight: 600 }}>Total Payable</Box>
                <Box sx={{ textAlign: 'right', fontWeight: 700, color: palette.primary.main }}>
                  {formatMoney(invoiceWallet ? due + fromWallet : due, { symbol: true })}
                </Box>
              </Box>
            </Box>
          </Box>

          {/* Pay from the patient's wallet (credit balance): Patient Collection's ticked invoices instead of cash / card /
              check, or one invoice first, with cash / card / check for the rest. Never applied unless ticked. */}
          {((pickInvoices && splitting) || invoice) && (
            <Box sx={panelSx(palette.positive['01'])}>
              <Controller
                control={control}
                name="useWallet"
                render={({ field }) => (
                  <CustomCheckbox
                    label="Pay with Wallet / Credit Balance"
                    disabled={walletHeld <= 0}
                    checked={field.value && walletHeld > 0}
                    onChange={(on) => {
                      field.onChange(on);
                      if (!on) setValue('walletAmount', '', { shouldValidate: false });
                    }}
                  />
                )}
              />
              <Typography sx={{ ...panelSubSx, mt: 0.5, mb: 0 }}>
                Wallet balance:{' '}
                <Box component="span" sx={{ fontWeight: 700, color: walletHeld > 0 ? palette.positive.main : palette.text.secondary }}>{formatMoney(walletHeld, { symbol: true })}</Box>
                {walletHeld <= 0 && heldVisits.length === 0 && ' — nothing paid ahead to use.'}
              </Typography>
              {heldVisits.length > 0 && (
                <Box sx={{ mt: 0.5 }}>
                  <Typography sx={{ fontSize: 12, color: palette.warning['70'], fontWeight: 600 }}>
                    {formatMoney(heldTotal(heldVisits), { symbol: true })} held for {invoice ? 'other visits' : 'visits'} — a visit's copay pays only its own invoice until its claim is posted, or the visit is cancelled or a No Show:
                  </Typography>
                  {heldVisits.map((visit) => (
                    <Typography key={visit.appointment} sx={{ fontSize: 12, color: palette.text.secondary }}>{heldVisitText(visit)}</Typography>
                  ))}
                </Box>
              )}
              {(walletOn || invoiceWallet) && (
                <Box sx={{ mt: 1.5, maxWidth: 360 }}>
                  <CustomLabel label="Amount from Wallet" isRequired />
                  <RHFInput<PaymentFormValues>
                    name="walletAmount"
                    control={control}
                    placeholder="0.00"
                    isDecimal
                    allowNegative
                    maxDecimals={2}
                    bgWhite
                    InputProps={{ startAdornment: <InputAdornment position="start">$</InputAdornment> }}
                  />
                  <Typography sx={{ fontSize: 12, color: palette.text.secondary, mt: 0.5 }}>
                    {invoice
                      ? 'Part of the Payment Amount taken from the wallet. Cash, card or check collects the rest; when the wallet covers it all they are not needed.'
                      : 'Taken from the wallet and applied to the ticked invoices, oldest first. It cannot be more than the wallet holds.'}
                  </Typography>
                </Box>
              )}
            </Box>
          )}

          {!noMethod && (
            <Box role="radiogroup" aria-label="Payment Method" sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(3, 1fr)' }, gap: 1.5 }}>
              {METHODS.map((m) => {
                const on = m.key === 'card' ? cardPicked : method === m.key;
                return (
                  <Box key={m.key} component="button" type="button" role="radio" aria-checked={on} disabled={walletCovers}
                    onClick={() => pickMethod(m.key)} sx={methodSx(on, walletCovers)}>
                    <Box component="span" sx={dotSx(on)} />
                    <MaterialSymbol name={m.icon} size={18} color={on ? palette.primary.main : palette.neutral['60']} />
                    {m.label}
                  </Box>
                );
              })}
            </Box>
          )}
          {errors.method && !noMethod && (
            <Typography role="alert" sx={{ fontSize: 12, color: palette.negative.main, mt: -1 }}>{errors.method.message}</Typography>
          )}

          {cardPicked && !noMethod && (
            <Box sx={panelSx(palette.secondary['10'])}>
              <Typography sx={{ ...panelTitleSx, fontSize: 14, mb: 0.25 }}>{invoice ? 'Card Payment — Select a Card' : 'Select a Card'}</Typography>
              <Typography sx={panelSubSx}>
                {checkout
                  ? 'No card selected: Continue takes you to Stripe\'s secure payment page to enter the card. Or select a saved card to charge it now.'
                  : stripe
                  ? 'The selected card is charged through Stripe now. If the bank asks, the patient verifies the card here. The invoice is marked paid only when Stripe confirms the charge, and the receipt opens.'
                  : 'No invoice is open here, so the card is charged on the clinic terminal and recorded against the card picked.'}
              </Typography>
              {cards.isLoading ? (
                <Box sx={cardRailSx}>{[0, 1, 2].map((i) => <Skeleton key={i} variant="rounded" height={128} />)}</Box>
              ) : (
                <>
                  {/* Three cards a page: arrows and dots turn the pages, and the picked card keeps its page in view. */}
                  <CardCarousel
                    role="radiogroup"
                    ariaLabel="Card"
                    focusIndex={cards.cards.findIndex((c) => c.uuid === card)}
                    items={[
                      ...cards.cards.map((c) => ({
                        key: c.uuid,
                        node: (
                          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
                            <SavedCard card={c} on={card === c.uuid} disabled={!usable(c)} onPick={() => setValue('card', stripe && card === c.uuid ? NO_CARD : c.uuid, { shouldValidate: true })} />
                            <PermissionGate permission="chart.edit_profile">
                              <Box sx={{ display: 'flex', gap: 1.5, px: 0.5 }}>
                                {!c.is_default && (
                                  <Box component="button" type="button" sx={linkTextSx} disabled={cardWrites.isSaving}
                                    onClick={() => void cardWrites.update(c.uuid, { is_default: true }).catch((e) => setFailure(apiMessage(e)))}>
                                    Set as default
                                  </Box>
                                )}
                                <Box component="button" type="button" sx={linkTextSx} disabled={cardWrites.isSaving} onClick={() => setRemoving(c)}>
                                  Remove
                                </Box>
                              </Box>
                            </PermissionGate>
                          </Box>
                        ),
                      })),
                      ...(stripe ? [{
                        key: 'add-card',
                        node: (
                          <PermissionGate permission="chart.edit_profile">
                            <Box component="button" type="button" onClick={() => setAddingCard(true)}
                              sx={{ ...cardTileSx(false, false), alignItems: 'center', justifyContent: 'center', borderStyle: 'dashed' }}>
                              <MaterialSymbol name="add" size={26} color={palette.primary.main} />
                              <Typography sx={{ fontSize: 14, fontWeight: 600 }}>Add new card</Typography>
                              <Typography sx={{ fontSize: 12, color: palette.text.secondary, textAlign: 'center' }}>Saved to the patient through Stripe</Typography>
                            </Box>
                          </PermissionGate>
                        ),
                      }] : []),
                    ]}
                  />
                  {!stripe && !cards.cards.length && !cards.denied && (
                    <Typography sx={{ fontSize: 13, color: palette.text.secondary }}>No saved cards — the terminal takes the card.</Typography>
                  )}
                </>
              )}
              {errors.card ? <Typography role="alert" sx={{ mt: 1, fontSize: 12, color: palette.negative.main }}>{errors.card.message}</Typography> : null}
              {cards.denied && <LookupDeniedHint thing="the patient's saved cards" />}
            </Box>
          )}

          {method === 'check' && !noMethod && (
            <Box sx={panelSx(palette.secondary['10'])}>
              <Typography sx={{ ...panelTitleSx, fontSize: 14, mb: 0.25 }}>Check Details</Typography>
              <Typography sx={panelSubSx}>The cheque number and the date written on it print on the receipt and show in the invoice&apos;s payment history.</Typography>
              <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 2 }}>
                <Box>
                  <CustomLabel label="Cheque No." isRequired />
                  <RHFInput<PaymentFormValues> name="reference" control={control} placeholder="Cheque No." maxLength={64} bgWhite />
                </Box>
                <Box>
                  <CustomLabel label="Cheque Date" isRequired />
                  <RHFDatePicker<PaymentFormValues> name="checkDate" control={control} bgWhite />
                </Box>
              </Box>
            </Box>
          )}
          {referenceLabel && method !== 'check' && !noMethod && (
            <Box sx={{ maxWidth: 360 }}>
              <CustomLabel label={referenceLabel} />
              <RHFInput<PaymentFormValues> name="reference" control={control} placeholder={referenceLabel} maxLength={64} bgWhite />
            </Box>
          )}

          {/* Each link stays on one line; on a phone the second drops under the first instead of both breaking mid-label. */}
          <Box sx={{ display: 'flex', flexWrap: 'wrap', columnGap: 3, rowGap: 1 }}>
            <Box component="button" type="button" sx={{ ...linkTextSx, whiteSpace: 'nowrap' }} onClick={() => setNotes((n) => ({ ...n, internal: !n.internal }))}>
              {notes.internal ? 'Hide' : 'Add'} Internal Note
            </Box>
            <Box component="button" type="button" sx={{ ...linkTextSx, whiteSpace: 'nowrap' }} onClick={() => setNotes((n) => ({ ...n, patient: !n.patient }))}>
              {notes.patient ? 'Hide' : 'Add'} Patient Payment Note
            </Box>
          </Box>
          {notes.internal && (
            <Box>
              <CustomLabel label="Internal Note" />
              <RHFTextArea<PaymentFormValues> name="internalNote" control={control} placeholder="Seen by staff only" minRow={2} maxLength={2000} />
            </Box>
          )}
          {notes.patient && (
            <Box>
              <CustomLabel label="Patient Payment Note" />
              <RHFTextArea<PaymentFormValues> name="patientNote" control={control} placeholder="Printed on the receipt" minRow={2} maxLength={2000} />
            </Box>
          )}
          {failure && <Typography role="alert" sx={{ fontSize: 13, color: palette.negative.main }}>{failure}</Typography>}
        </Box>
        <Box sx={compactDialogFooterSx}>
          <CustomButton variant="outline" disabled={busy} onClick={onClose}>Cancel</CustomButton>
          {invoice && (
            <PermissionGate permission="billing.send_payment_request">
              <CustomButton variant="outline" loading={send.isPending} disabled={paying} onClick={() => void sendRequest()}>Send Request</CustomButton>
            </PermissionGate>
          )}
          <CustomButton type="submit" loading={paying} disabled={send.isPending}>{submitLabel}</CustomButton>
        </Box>
      </Box>
      {addingCard && (
        <StripeCardDialog
          startSetup={cardWrites.startStripeCard}
          save={cardWrites.saveStripeCard}
          onCancel={() => setAddingCard(false)}
          onSaved={({ data }) => { setJustAdded(data.uuid); setAddingCard(false); }}
        />
      )}
      <ConfirmationPopUp
        open={confirming !== null}
        title="Confirm Payment"
        confirmLabel="Confirm & Pay"
        message={confirming && (
          <PaymentConfirmSummary values={confirming} balance={balance} cardLabel={savedCardLabel(cards.cards, confirming.card)} />
        )}
        onClose={() => setConfirming(null)}
        onConfirm={confirm}
      />
      <ConfirmationPopUp
        open={removing !== null}
        destructive
        title="Remove card?"
        message={removing ? `${removing.brand || 'Card'} ending ${removing.last_four} will be removed from this patient and from Stripe.` : ''}
        confirmLabel="Remove"
        loading={cardWrites.isSaving}
        onClose={() => setRemoving(null)}
        onConfirm={() => {
          if (!removing) return;
          void cardWrites.remove(removing.uuid)
            .catch((e) => setFailure(apiMessage(e)))
            .finally(() => setRemoving(null));
        }}
      />
    </CustomDialog>
  );
}

/** "Visa ending 4242" for a picked saved card; nothing when none is picked. */
function savedCardLabel(cards: readonly PatientPaymentCard[], uuid: string) {
  const picked = cards.find((c) => c.uuid === uuid);
  return picked ? `${picked.brand || 'Card'} ending ${picked.last_four}` : null;
}

/** How the payment is taken, in a line, for the confirmation. */
function methodLine(values: PaymentFormValues, cardLabel: string | null) {
  if (values.method === 'check') return `Check #${values.reference}${values.checkDate ? ` · dated ${formatDate(values.checkDate)}` : ''}`;
  if (values.method === 'stripe') return cardLabel ? `Card (Stripe) · ${cardLabel}` : 'Card (Stripe Checkout)';
  if (values.method === 'card') return cardLabel ? `Card (Terminal) · ${cardLabel}` : 'Card (Terminal)';
  return 'Cash';
}

/** Confirm Payment's body: what is paid from where, the total, and the balance left. Spans: it sits inside a heading. */
function PaymentConfirmSummary({ values, balance, cardLabel }: { values: PaymentFormValues; balance?: number; cardLabel: string | null }) {
  const { wallet, method } = paymentParts(values);
  const total = Math.round((wallet + method) * 100) / 100;
  const row = (label: string, amount: number, strong = false) => (
    <>
      <Box component="span" sx={{ fontWeight: strong ? 600 : 400 }}>{label}</Box>
      <Box component="span" sx={{ textAlign: 'right', fontWeight: strong ? 700 : 500 }}>{formatMoney(amount, { symbol: true })}</Box>
    </>
  );
  return (
    <Box component="span" sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
      <Box component="span" sx={{ fontSize: 14, color: palette.text.secondary }}>Review how this payment is taken before it is collected.</Box>
      <Box component="span" sx={{ ...miniTableSx, p: 1.5, display: 'grid', gridTemplateColumns: '1fr auto', rowGap: 1, fontSize: 14 }}>
        {balance !== undefined && row('Balance Due', balance)}
        {wallet > 0 && row('From Wallet', wallet)}
        {method > 0 && row(methodLine(values, cardLabel), method)}
        <Box component="span" sx={{ gridColumn: '1 / -1', borderTop: `1px solid ${palette.neutral['10']}` }} />
        {row('Total to Pay', total, true)}
        {balance !== undefined && row('Balance After Payment', Math.max(0, Math.round((balance - total) * 100) / 100))}
      </Box>
    </Box>
  );
}

/** Left panel: what has been paid on this invoice so far (Record Payment: where the money goes). */
function BalanceSummary({ invoiceUuid, patient, visitCopay = false }: { invoiceUuid?: string; patient: { name: string; mrn: string }; visitCopay?: boolean }) {
  const { invoice, isLoading } = useInvoiceDetail(invoiceUuid ?? null);
  return (
    <Box sx={panelSx(palette.informative['05'])}>
      <Typography sx={panelTitleSx}>Balance Summary</Typography>
      {visitCopay ? (
        <Typography sx={{ ...panelSubSx, mt: 1 }}>
          Recorded as {patient.name}&apos;s patient responsibility for this appointment (MRN {patient.mrn}). It stays with this
          visit — it is not applied to other invoices — and is counted as paid on its claim.
        </Typography>
      ) : !invoiceUuid ? (
        <Typography sx={{ ...panelSubSx, mt: 1 }}>
          Applied to {patient.name}&apos;s oldest open invoices first (MRN {patient.mrn}); anything over the balance is kept as credit.
        </Typography>
      ) : (
        <>
          <Typography sx={panelSubSx}>Payment history for this invoice</Typography>
          <Box sx={miniTableSx}>
            <Box sx={miniHeadSx}><Box>Date</Box><Box>Payment Mode</Box><Box sx={{ textAlign: 'right' }}>Amount</Box></Box>
            {isLoading && <Box sx={miniRowSx}><Skeleton width={80} /><Skeleton /><Skeleton width={60} /></Box>}
            {invoice?.allocations.map((a) => (
              <Box key={a.uuid} sx={{ ...miniRowSx, opacity: a.released_at ? 0.6 : 1 }}>
                <Box>{formatDate(allocationAt(a))}</Box>
                <Box sx={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {allocationModeOf(a)}{a.released_at ? ' · moved to credit' : ''}
                </Box>
                <Box sx={{ textAlign: 'right', fontWeight: 600 }}>{money(a.amount, { symbol: true })}</Box>
              </Box>
            ))}
            {invoice && !invoice.allocations.length && (
              <Typography sx={{ fontSize: 13, color: palette.text.secondary, textAlign: 'center', py: 2 }}>No payments yet.</Typography>
            )}
          </Box>
          {invoice && Number(invoice.paid_amount) > 0 && (
            <Typography sx={{ fontSize: 12.5, color: palette.text.secondary, mt: 1 }}>
              Paid so far {money(invoice.paid_amount, { symbol: true })} of {money(invoice.total, { symbol: true })}.
            </Typography>
          )}
        </>
      )}
    </Box>
  );
}

/** The fields a card tile draws: the practice's card row or the portal's narrower one. */
type CardTile = Pick<PatientPaymentCard, 'uuid' | 'brand' | 'last_four' | 'cardholder_name' | 'expiry_month' | 'expiry_year' | 'is_default'>;

/** One saved card, drawn like the card itself: brand, masked number, holder, expiry. */
export function SavedCard({ card, on, disabled, onPick }: { card: CardTile; on: boolean; disabled: boolean; onPick: () => void }) {
  const brand = card.brand || 'Card';
  return (
    <Box
      component="button"
      type="button"
      role="radio"
      aria-checked={on}
      aria-label={`${brand} ending ${card.last_four}${card.is_default ? ', default card' : ''}${disabled ? ', not saved with Stripe' : ''}`}
      disabled={disabled}
      onClick={onPick}
      sx={cardTileSx(on, disabled)}
    >
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <Box component="span" sx={brandSx(BRAND_COLOR[brand] ?? palette.neutral['60'])}>{brand.toUpperCase()}</Box>
        {on && <MaterialSymbol name="check_circle" size={20} color={palette.primary.main} />}
      </Box>
      <Typography sx={cardNumberSx}>•••• •••• •••• {card.last_four}</Typography>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 1, mt: 'auto' }}>
        <Typography sx={{ fontSize: 12.5, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{card.cardholder_name}</Typography>
        <Typography sx={{ fontSize: 12.5, color: palette.text.secondary }}>
          {String(card.expiry_month).padStart(2, '0')}/{String(card.expiry_year).slice(-2)}
        </Typography>
      </Box>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 0.75 }}>
        {card.is_default && (
          <Box component="span" sx={cardChipSx('default')}>
            <MaterialSymbol name="star" size={13} />
            Default
          </Box>
        )}
        {disabled ? (
          <Box component="span" sx={cardChipSx('blocked')}>Not saved with Stripe</Box>
        ) : (
          <Box component="span" sx={cardChipSx('active')}>
            <Box component="span" aria-hidden sx={activeDotSx} />
            Active
          </Box>
        )}
      </Box>
    </Box>
  );
}
