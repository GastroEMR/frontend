import { useEffect, useRef, useState } from 'react';
import { Box, Skeleton, Typography } from '@mui/material';
import { CustomButton, CustomCheckbox, CustomDialog, CustomInput } from '../../../../components/common';
import { describeApiError } from '../../../../lib/api-error';
import { msg } from '../../../../lib/field-schemas';
import { loadStripe, type StripeCardElement, type StripeJs } from '../../../../lib/stripe-js';
import { palette } from '../../../../theme/palette';
import FormField from '../patient-add-components/form-field';
import { fieldErrorSx, fieldHintSx } from './patient-chart-styles';

/** Asked before a card is kept: it may be charged later for this patient's balances. */
const CONSENT_LABEL = 'The patient agrees to keep this card on file and to have it charged for future balances.';

/** The theme's `sm` breakpoint, read once when Stripe's field is created (it takes no media queries). */
const PHONE_QUERY = '(max-width:599.95px)';

/**
 * Add Card, saved into Stripe. The number, expiry and CVC are typed into
 * Stripe's own field (an iframe from Stripe) and go straight to Stripe — they
 * never reach our server. Stripe saves the card to the patient; we then record
 * what Stripe reports back (brand, last four, expiry), so the card can be
 * charged from Collect Payment. Opened from the chart and from Collect Payment.
 */
export default function StripeCardDialog<R>({ startSetup, save, onCancel, onSaved }: {
  /** `{client_secret, publishable_key}` for this patient. */
  startSetup: () => Promise<{ client_secret: string; publishable_key: string }>;
  save: (body: { setup_intent: string; cardholder_name: string; is_default: boolean; consent: boolean }) => Promise<R>;
  onCancel: () => void;
  /** What `save` answered — the card as saved, so a caller can pick it. */
  onSaved: (result: R) => void;
}) {
  const host = useRef<HTMLDivElement>(null);
  const stripe = useRef<{ js: StripeJs; card: StripeCardElement; secret: string } | null>(null);
  const [ready, setReady] = useState(false);
  const [complete, setComplete] = useState(false);
  const [name, setName] = useState('');
  const [isDefault, setIsDefault] = useState(false);
  const [consent, setConsent] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState<{ name?: string; card?: string; consent?: string; form?: string }>({});
  // A page still isolated from a video visit blocks Stripe's card frame (firebase.json); a reload clears it.
  const isolated = window.crossOriginIsolated;

  // On open: a SetupIntent for this patient, Stripe.js, and Stripe's card field mounted in place.
  useEffect(() => {
    if (isolated) return;
    let card: StripeCardElement | null = null;
    let live = true;
    startSetup()
      .then(async ({ client_secret, publishable_key }) => {
        const js = await loadStripe(publishable_key);
        if (!live || !host.current) return;
        // Phones: Stripe's one-line field is ~255px there and drew "Card number" over "MM / YY" — the brand
        // icon and a point of type give the number its room back.
        const phone = window.matchMedia(PHONE_QUERY).matches;
        card = js.elements().create('card', {
          hidePostalCode: true,
          hideIcon: phone,
          // No "save with Link": the card is saved to this patient at Stripe, not to the payer's Link wallet.
          disableLink: true,
          style: { base: { fontSize: phone ? '14px' : '15px', color: palette.text.primary, '::placeholder': { color: palette.neutral['40'] } } },
        });
        card.on('change', (e) => { setComplete(e.complete); setErrors((x) => ({ ...x, card: e.error?.message })); });
        card.mount(host.current);
        stripe.current = { js, card, secret: client_secret };
        setReady(true);
      })
      .catch((error) => live && setErrors({ form: describeApiError(error, 'Stripe could not be reached. Close this and try again.') }));
    return () => { live = false; card?.destroy(); };
    // Once per open: a new SetupIntent each time the dialog opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const next = {
      name: name.trim() ? undefined : msg.required('Cardholder Name'),
      card: complete ? undefined : msg.invalid('Card'),
      consent: consent ? undefined : "Confirm the patient's consent to keep this card on file.",
    };
    setErrors(next);
    if (next.name || next.card || next.consent || !stripe.current) return;
    setSaving(true);
    try {
      const { js, card, secret } = stripe.current;
      const result = await js.confirmCardSetup(secret, { payment_method: { card, billing_details: { name: name.trim() } } });
      if (result.error || !result.setupIntent) {
        setErrors({ card: result.error?.message ?? 'Stripe could not save this card.' });
        return;
      }
      try {
        onSaved(await save({ setup_intent: result.setupIntent.id, cardholder_name: name.trim(), is_default: isDefault, consent }));
      } catch (error) {
        // Stripe has confirmed this SetupIntent and cannot confirm it again: the next try needs a fresh one.
        setErrors({ form: describeApiError(error, 'Could not save the card.') });
        setReady(false);
        stripe.current.secret = (await startSetup()).client_secret;
        setReady(true);
      }
    } catch (error) {
      setErrors({ form: describeApiError(error, 'Could not save the card.') });
    } finally {
      setSaving(false);
    }
  };

  return (
    <CustomDialog title="Add Card" open onClose={saving ? () => {} : onCancel} width="34rem">
      <Box component="form" noValidate onSubmit={(e) => void submit(e)} sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 0.5 }}>
        <FormField label="Cardholder Name" required>
          <CustomInput
            name="cardholderName"
            placeholder="Name as printed on the card"
            value={name}
            onChange={(e) => setName(e.target.value)}
            hasError={!!errors.name}
            errorMessage={errors.name}
          />
        </FormField>
        <FormField label="Card" required>
          <Box
            sx={{
              border: `1px solid ${errors.card ? palette.negative.main : palette.neutral['20']}`,
              borderRadius: '8px',
              px: { xs: 1, sm: 1.5 },
              py: 1.5,
              backgroundColor: palette.solid.white,
              minHeight: 46,
            }}
          >
            {!ready && !errors.form && !isolated && <Skeleton height={20} />}
            <Box ref={host} sx={{ display: ready ? 'block' : 'none' }} />
          </Box>
          {errors.card
            ? <Typography sx={fieldErrorSx}>{errors.card}</Typography>
            : <Typography sx={fieldHintSx}>Typed into Stripe&apos;s secure field: the number never reaches this system.</Typography>}
        </FormField>
        <CustomCheckbox checked={isDefault} onChange={() => setIsDefault(!isDefault)} label="Set as the default card for this patient" />
        <Box>
          <CustomCheckbox checked={consent} onChange={() => setConsent(!consent)} label={CONSENT_LABEL} />
          {errors.consent ? <Typography sx={fieldErrorSx}>{errors.consent}</Typography> : null}
        </Box>
        {isolated && (
          <Typography role="alert" sx={fieldErrorSx}>
            The card field cannot load on this page after a video visit. Reload the page, then add the card.
          </Typography>
        )}
        {errors.form && <Typography role="alert" sx={fieldErrorSx}>{errors.form}</Typography>}
        <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1, pt: 0.5 }}>
          <CustomButton variant="outline" size="md" onClick={onCancel} disabled={saving}>Cancel</CustomButton>
          {isolated
            ? <CustomButton size="md" onClick={() => window.location.reload()}>Reload</CustomButton>
            : <CustomButton size="md" type="submit" loading={saving} disabled={!ready}>Add Card</CustomButton>}
        </Box>
      </Box>
    </CustomDialog>
  );
}
