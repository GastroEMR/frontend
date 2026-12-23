import { Box, Typography } from '@mui/material';
import { zodResolver } from '@hookform/resolvers/zod';
import { Controller, useForm } from 'react-hook-form';
import { CustomButton, CustomCheckbox, CustomDialog, CustomInput } from '../../../../components/common';
import { RHFInput } from '../../../../components/common/rhf-wrappers';
import { fieldErrorsFrom } from '../../../../lib/api-error';
import FormField from '../patient-add-components/form-field';
import { cardFormSchema, expiryParts, type CardFormValues } from './card-form-schema';
import { fieldHintSx } from './patient-chart-styles';

/** The API's field names, in the form's terms. */
const FIELD_FOR: Record<string, keyof CardFormValues> = {
  expiry_month: 'expiry',
  expiry_year: 'expiry',
  cardholder_name: 'cardholderName',
  is_default: 'isDefault',
};

export type EditCardBody = { cardholder_name: string; expiry_month: number; expiry_year: number; is_default: boolean };

/**
 * Edit Card, on the chart and the portal. The number is shown, masked, and
 * cannot be changed: a different card is a new card, added through Stripe.
 * Only the cardholder, the expiry (MM / YY, as on Stripe's field — the server
 * passes it on to Stripe for a card saved there) and the default change.
 */
export default function EditCardDialog({ card, onCancel, onSave }: {
  /** `maskedNumber` as the list shows it; `expiry` is `MM/YY`. */
  card: { maskedNumber: string; cardholderName: string; expiry: string; isDefault: boolean };
  onCancel: () => void;
  /** Rejects on failure, so a server-side field error lands on its field. */
  onSave: (body: EditCardBody) => Promise<unknown>;
}) {
  const { control, handleSubmit, setError, formState: { isSubmitting } } = useForm<CardFormValues>({
    resolver: zodResolver(cardFormSchema(false)),
    defaultValues: { cardNumber: '', cardholderName: card.cardholderName, expiry: card.expiry, isDefault: card.isDefault },
  });

  const submit = handleSubmit(async (values) => {
    const { month, year } = expiryParts(values.expiry);
    try {
      await onSave({ cardholder_name: values.cardholderName.trim(), expiry_month: month, expiry_year: year, is_default: values.isDefault });
    } catch (error) {
      for (const [apiField, message] of Object.entries(fieldErrorsFrom(error))) {
        if (FIELD_FOR[apiField]) setError(FIELD_FOR[apiField], { message });
      }
    }
  });

  return (
    <CustomDialog title="Edit Card" open onClose={isSubmitting ? () => {} : onCancel} width="34rem">
      <Box component="form" noValidate onSubmit={(e) => void submit(e)} sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 0.5 }}>
        <FormField label="Card Number">
          <CustomInput name="cardNumber" placeholder="" value={card.maskedNumber} onChange={() => {}} disableField />
          <Typography sx={fieldHintSx}>The card number cannot be changed. To use a different card, add it as a new card.</Typography>
        </FormField>
        <FormField label="Cardholder Name" required>
          <RHFInput<CardFormValues> name="cardholderName" control={control} placeholder="Name as printed on the card" mask="name" />
        </FormField>
        <FormField label="Expiry" required>
          <RHFInput<CardFormValues> name="expiry" control={control} placeholder="MM/YY" mask="expiry" />
        </FormField>
        <Controller
          name="isDefault"
          control={control}
          render={({ field }) => (
            <CustomCheckbox checked={field.value} onChange={() => field.onChange(!field.value)} label="Set as the default card" />
          )}
        />
        <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1, pt: 0.5 }}>
          <CustomButton variant="outline" size="md" onClick={onCancel} disabled={isSubmitting}>Cancel</CustomButton>
          <CustomButton size="md" type="submit" loading={isSubmitting}>Save Changes</CustomButton>
        </Box>
      </Box>
    </CustomDialog>
  );
}
