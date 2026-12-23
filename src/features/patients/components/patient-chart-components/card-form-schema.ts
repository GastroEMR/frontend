import { z } from 'zod';
import { required } from '../../../../lib/field-schemas';

/*
 * The card-number helpers live in `lib/card-number.ts`: the patient portal asks
 * for a card too, and it may not import from this feature. Re-exported here so
 * the call sites in this folder — and this file's own test — keep working.
 */
export * from '../../../../lib/card-number';

// Imported as well as re-exported: `export … from` forwards the names without
// binding them locally, and the schema below calls one of them.
import { refineCard } from '../../../../lib/card-number';

const baseCardSchema = z.object({
  /** Typed here, never sent: see `saveCard` in `profile-module.tsx`. */
  cardNumber: z.string(),
  cardholderName: required('Cardholder Name'),
  expiry: z.string(),
  isDefault: z.boolean(),
});

export type CardFormValues = z.infer<typeof baseCardSchema>;

/**
 * A card as the desk records it.
 *
 * The number is asked for, because that is what the person is holding — but
 * only the brand and the last four ever leave this form. Nothing stores a
 * full number or a CVV: keeping a CVV after authorisation is prohibited by
 * PCI-DSS, and holding numbers would put the clinic in PCI scope. Editing an
 * existing card therefore cannot show its number back, so `requireNumber` is
 * false there.
 */
export function cardFormSchema(requireNumber: boolean) {
  return baseCardSchema.superRefine((values, ctx) =>
    refineCard(
      ctx,
      { value: values.cardNumber, path: 'cardNumber' },
      { value: values.expiry, path: 'expiry', label: 'Expiry' },
      requireNumber,
    ),
  );
}

export const emptyCardValues = (overrides: Partial<CardFormValues> = {}): CardFormValues => ({
  cardNumber: '',
  cardholderName: '',
  expiry: '',
  isDefault: false,
  ...overrides,
});
