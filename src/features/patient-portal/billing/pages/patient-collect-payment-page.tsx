import { useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Box, InputAdornment, Skeleton, Typography } from '@mui/material';
import { CardCarousel, CardSkeleton, ConfirmationPopUp, CustomButton, CustomLabel, MaterialSymbol } from '../../../../components/common';
import { CustomCheckbox } from '../../../../components/common/custom-checkbox/custom-checkbox';
import { RHFInput } from '../../../../components/common/rhf-wrappers';
import { ApiError } from '../../../../api/client';
import { describeApiError } from '../../../../lib/api-error';
import { formatDate, formatMoney } from '../../../../lib/formatters';
import { loadStripe } from '../../../../lib/stripe-js';
import type { InvoiceDetail } from '../../../../sdk/schemas';
import { palette } from '../../../../theme/palette';
import {
  cardRailSx, cardTileSx, linkTextSx, miniHeadSx, miniRowSx, miniTableSx, panelSubSx, panelSx, panelTitleSx, paymentModeOf, SavedCard, topGridSx,
} from '../../../billing';
import type { PortalPaymentCard } from '../../../../sdk/schemas';
import { StripeCardDialog } from '../../../patients';
import { usePortalCollect, usePortalStatement } from '../hooks/use-portal-billing';
import { collectSchema, type CollectValues } from '../utils/collect-schema';

const usd = (value: number | string) => formatMoney(Number(value), { symbol: true });
const BACK = '/patient/billing';

/**
 * Collect Payment (`/patient/billing/pay/:uuid`) — the provider portal's Collect Payment layout: what is already
 * paid and the balance on top, then the card. With no card selected, Pay goes to Stripe's own secure page for
 * the amount, and Stripe sends the patient back to Billing. With a card saved with Stripe selected (or one added
 * now through Stripe's card field — the number never reaches our server), it is charged here, with the bank's
 * 3-D Secure check when it asks. Part of the balance is fine. The statement is paid only on Stripe's success.
 */
export default function PatientCollectPaymentPage() {
  const { uuid = '' } = useParams();
  const navigate = useNavigate();
  const { invoice, isLoading, isError } = usePortalStatement(uuid);
  // Sent here by a late cancel: what just happened and what to do next.
  const notice = (useLocation().state as { notice?: string } | null)?.notice;

  return (
    <Box sx={{ display: 'grid', gap: 2 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
        <CustomButton variant="text" icon={<MaterialSymbol name="chevron_left" size={18} />} onClick={() => navigate(BACK)}>Billing</CustomButton>
      </Box>
      <Typography component="h1" sx={{ fontSize: { xs: 20, md: 23 }, fontWeight: 700, letterSpacing: '-0.015em', color: palette.text.primary }}>
        Collect Payment{invoice?.invoice_number ? ` — ${invoice.invoice_number}` : ''}
      </Typography>
      {notice && <Typography role="status" sx={{ fontSize: 14, color: palette.text.secondary }}>{notice}</Typography>}
      {isLoading && <CardSkeleton fields={8} />}
      {isError && <Typography sx={{ fontSize: 14, color: palette.negative.main }}>We couldn&apos;t load this statement. Go back and try again.</Typography>}
      {invoice && (Number(invoice.balance) > 0 && ['pending', 'partially_paid'].includes(invoice.status)
        ? <CollectForm invoice={invoice} onPaid={() => navigate(`${BACK}?tab=payments&checkout=success`)} />
        : <Typography sx={{ fontSize: 14, color: palette.text.secondary }}>This statement has nothing left to pay.</Typography>)}
    </Box>
  );
}

function CollectForm({ invoice, onPaid }: { invoice: InvoiceDetail; onPaid: () => void }) {
  const balance = Number(invoice.balance);
  const navigate = useNavigate();
  const { cards, cardsLoading, startCardSetup, saveCard, removeCard, removingCard, pay } = usePortalCollect();
  const [addingCard, setAddingCard] = useState(false);
  /** The card awaiting a "yes, remove it" — nothing is deleted on one click. */
  const [removing, setRemoving] = useState<PortalPaymentCard | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  // One id per attempt: a double click or a retried request charges the card once (the server's `request_id`).
  const [attempt, setAttempt] = useState(() => crypto.randomUUID());
  // Starts blank (Pay Full Amount fills the balance) and on no card: Pay goes to Stripe's page unless a saved card is picked.
  const { control, handleSubmit, setValue, formState: { isSubmitting } } = useForm<CollectValues>({
    resolver: zodResolver(collectSchema(balance)),
    defaultValues: { amount: '', card: '' },
  });
  const [amount, card] = useWatch({ control, name: ['amount', 'card'] });
  const due = Number(amount) > 0 ? Number(amount) : 0;
  const full = balance.toFixed(2);
  // Ticked while the amount is the whole balance, typed or filled; unticking clears it.
  const payingFull = Number(amount) === balance;

  const submit = handleSubmit(async (values) => {
    setFailure(null);
    const body = { amount: values.amount, card: values.card || null, request_id: attempt };
    try {
      let result = await pay(invoice.uuid, body);
      if (result.checkout_url) {
        // No card picked: Stripe's own page takes the card and sends the patient back to Billing.
        window.location.assign(result.checkout_url);
        return;
      }
      if (result.client_secret && result.publishable_key) {
        // The bank wants 3-D Secure: Stripe shows its challenge, then the same attempt asks how it ended.
        const verified = await (await loadStripe(result.publishable_key)).confirmCardPayment(result.client_secret);
        if (verified.error) {
          setAttempt(crypto.randomUUID());
          setFailure(verified.error.message ?? 'Your bank did not verify the card. Try again or use another card.');
          return;
        }
        result = await pay(invoice.uuid, body);
      }
      if (result.status !== 'paid') {
        setFailure('Stripe is still processing this payment. Your statement updates once Stripe confirms it.');
        return;
      }
      onPaid();
    } catch (error) {
      // An answer (a decline): the next try is a new attempt. No answer keeps the id, so a retry finds the charge.
      if (error instanceof ApiError) setAttempt(crypto.randomUUID());
      setFailure(describeApiError(error, 'The payment did not go through. Please try again.'));
    }
  });

  return (
    <Box component="form" noValidate onSubmit={(e) => { e.preventDefault(); void submit(); }} sx={{ display: 'grid', gap: 2 }}>
      <Box sx={topGridSx}>
        <Box sx={panelSx(palette.informative['05'])}>
          <Typography sx={panelTitleSx}>Balance Summary</Typography>
          <Typography sx={panelSubSx}>
            {invoice.provider?.name ? `${invoice.provider.name} · ` : ''}Invoiced {formatDate(invoice.invoice_date)} · due {formatDate(invoice.due_date)}
          </Typography>
          <Box sx={miniTableSx}>
            <Box sx={miniHeadSx}><Box>Date</Box><Box>Payment Mode</Box><Box sx={{ textAlign: 'right' }}>Amount</Box></Box>
            {invoice.allocations.map((a) => (
              <Box key={a.uuid} sx={{ ...miniRowSx, opacity: a.released_at ? 0.6 : 1 }}>
                <Box>{formatDate(a.payment.received_at)}</Box>
                <Box sx={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{paymentModeOf(a.payment)}</Box>
                <Box sx={{ textAlign: 'right', fontWeight: 600 }}>{usd(a.amount)}</Box>
              </Box>
            ))}
            {!invoice.allocations.length && (
              <Typography sx={{ fontSize: 13, color: palette.text.secondary, textAlign: 'center', py: 2 }}>No payments yet.</Typography>
            )}
          </Box>
          <Typography sx={{ fontSize: 12.5, color: palette.text.secondary, mt: 1 }}>
            Paid so far {usd(invoice.paid_amount)} of {usd(invoice.total)}.
          </Typography>
        </Box>

        <Box sx={panelSx(palette.primary['00'])}>
          <Typography sx={{ ...panelTitleSx, mb: 1.5 }}>
            Balance Due: <Box component="span" sx={{ color: palette.negative.main }}>{usd(balance)}</Box>
          </Typography>
          <CustomLabel label="Payment Amount" isRequired />
          <RHFInput<CollectValues>
            name="amount"
            control={control}
            placeholder="0.00"
            isDecimal
            bgWhite
            InputProps={{ startAdornment: <InputAdornment position="start">$</InputAdornment> }}
          />
          <Box sx={{ mt: 1 }}>
            <CustomCheckbox
              size="sm"
              label={`Pay Full Amount (${usd(balance)})`}
              checked={payingFull}
              onChange={(checked) => setValue('amount', checked ? full : '', { shouldValidate: checked })}
            />
          </Box>
          <Typography sx={{ ...panelTitleSx, fontSize: 14, mt: 2, mb: 1 }}>Payment Summary</Typography>
          <Box sx={{ ...miniTableSx, p: 1.5, display: 'grid', gridTemplateColumns: '1fr auto', rowGap: 1, fontSize: 13.5 }}>
            <Box>Base Amount</Box><Box sx={{ textAlign: 'right' }}>{usd(due)}</Box>
            <Box>Processing Fee</Box><Box sx={{ textAlign: 'right' }}>{usd(0)}</Box>
            <Box sx={{ gridColumn: '1 / -1', borderTop: `1px solid ${palette.neutral['10']}` }} />
            <Box sx={{ fontWeight: 600 }}>Total Payable</Box>
            <Box sx={{ textAlign: 'right', fontWeight: 700, color: palette.primary.main }}>{usd(due)}</Box>
          </Box>
        </Box>
      </Box>

      <Box sx={panelSx(palette.secondary['10'])}>
        <Typography sx={{ ...panelTitleSx, fontSize: 14, mb: 0.25 }}>Card Payment</Typography>
        <Typography sx={panelSubSx}>
          {card
            ? 'The selected card is charged securely through Stripe. If your bank asks, you verify the card here. Click the card again to pay on Stripe\'s page instead.'
            : 'No card selected: Pay takes you to Stripe\'s secure payment page to enter your card. Or select a saved card to pay with it now.'}
        </Typography>
        {cardsLoading ? (
          <Box sx={cardRailSx}>{[0, 1, 2].map((i) => <Skeleton key={i} variant="rounded" height={128} />)}</Box>
        ) : (
          <CardCarousel
            role="radiogroup"
            ariaLabel="Card"
            focusIndex={cards.findIndex((c) => c.uuid === card)}
            items={[
              ...cards.map((c) => ({
                key: c.uuid,
                node: (
                  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
                    <SavedCard card={c} on={card === c.uuid} disabled={!c.chargeable}
                      onPick={() => setValue('card', card === c.uuid ? '' : c.uuid)} />
                    <Box component="button" type="button" sx={{ ...linkTextSx, alignSelf: 'flex-start', px: 0.5 }}
                      disabled={removingCard} onClick={() => setRemoving(c)}>
                      Remove
                    </Box>
                  </Box>
                ),
              })),
              {
                key: 'add-card',
                node: (
                  <Box component="button" type="button" onClick={() => setAddingCard(true)}
                    sx={{ ...cardTileSx(false, false), alignItems: 'center', justifyContent: 'center', borderStyle: 'dashed' }}>
                    <MaterialSymbol name="add" size={26} color={palette.primary.main} />
                    <Typography sx={{ fontSize: 14, fontWeight: 600 }}>Add new card</Typography>
                    <Typography sx={{ fontSize: 12, color: palette.text.secondary, textAlign: 'center' }}>Saved securely with Stripe</Typography>
                  </Box>
                ),
              },
            ]}
          />
        )}
      </Box>

      {failure && <Typography role="alert" sx={{ fontSize: 13, color: palette.negative.main }}>{failure}</Typography>}
      <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1.5 }}>
        <CustomButton variant="outline" disabled={isSubmitting} onClick={() => navigate(BACK)}>Cancel</CustomButton>
        <CustomButton type="submit" loading={isSubmitting}>{card ? `Pay ${usd(due)}` : `Continue to Stripe · ${usd(due)}`}</CustomButton>
      </Box>

      {addingCard && (
        <StripeCardDialog
          startSetup={startCardSetup}
          save={saveCard}
          onCancel={() => setAddingCard(false)}
          onSaved={({ data }) => {
            setAddingCard(false);
            setValue('card', data.uuid);
          }}
        />
      )}
      <ConfirmationPopUp
        open={removing !== null}
        destructive
        title="Remove card?"
        message={removing ? `${removing.brand || 'Card'} ending ${removing.last_four} will be removed from your record and can no longer be used to pay.` : ''}
        confirmLabel="Remove"
        loading={removingCard}
        onClose={() => setRemoving(null)}
        onConfirm={() => {
          if (!removing) return;
          const uuid = removing.uuid;
          void removeCard(uuid)
            // A removed card cannot stay picked: Pay falls back to Stripe's page.
            .then(() => { if (card === uuid) setValue('card', ''); })
            .catch((e) => setFailure(describeApiError(e, 'Could not remove this card. Please try again.')))
            .finally(() => setRemoving(null));
        }}
      />
    </Box>
  );
}
