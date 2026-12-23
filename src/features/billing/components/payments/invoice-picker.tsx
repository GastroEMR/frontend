import { Controller, useWatch, type Control, type UseFormSetValue } from 'react-hook-form';
import { Box, InputAdornment, Skeleton, Typography } from '@mui/material';
import { CustomCheckbox, LookupDeniedHint } from '../../../../components/common';
import { RHFInput } from '../../../../components/common/rhf-wrappers';
import { formatDate } from '../../../../lib/formatters';
import type { CollectionCharge } from '../../../../sdk/schemas';
import { palette } from '../../../../theme/palette';
import { money } from '../billing-format';
import { miniTableSx, panelSubSx, panelSx, panelTitleSx, pickCaptionSx, pickHeadSx, pickRowSx } from './collect-payment-styles';
import type { PaymentFormValues } from './payment-schema';

/**
 * Record Payment's left panel in Patient Collection: the patient's open invoices.
 * Tick the ones being paid and type how much goes on each (it starts at the
 * invoice's balance); the payment is their sum. `charges` and the form's
 * `splits` are the same rows in the same order.
 */
export default function InvoicePicker({ control, setValue, charges, loading, denied, patient, error }: {
  control: Control<PaymentFormValues>;
  setValue: UseFormSetValue<PaymentFormValues>;
  charges: CollectionCharge[];
  loading: boolean;
  /** The invoices could not be read (role): the payment is still taken, oldest invoice first. */
  denied: boolean;
  patient: { name: string; mrn: string };
  /** "Select an Invoice." when Collect is pressed with nothing ticked. */
  error?: string;
}) {
  const splits = useWatch({ control, name: 'splits' });
  return (
    <Box sx={panelSx(palette.informative['05'])}>
      <Typography sx={panelTitleSx}>Invoices to Pay</Typography>
      {loading ? (
        <Box sx={{ mt: 1.5, display: 'flex', flexDirection: 'column', gap: 1 }}>
          {[0, 1, 2].map((i) => <Skeleton key={i} variant="rounded" height={44} />)}
        </Box>
      ) : !splits.length ? (
        <>
          <Typography sx={{ ...panelSubSx, mt: 1 }}>
            Applied to {patient.name}&apos;s oldest open invoices first (MRN {patient.mrn}); anything over the balance is kept as credit.
          </Typography>
          {denied && <LookupDeniedHint thing="the patient's invoices" />}
        </>
      ) : (
        <>
          <Typography sx={panelSubSx}>Select the invoices this payment is for and enter the amount for each.</Typography>
          <Box sx={{ ...miniTableSx, maxHeight: 300, overflowY: 'auto' }}>
            <Box sx={pickHeadSx}><Box /><Box>Invoice</Box><Box sx={{ textAlign: 'right' }}>Balance</Box><Box>Amount to Pay</Box></Box>
            {charges.map((charge, index) => {
              const split = splits[index];
              if (!split || split.invoice !== charge.invoice) return null;
              return (
                <Box key={charge.invoice} sx={pickRowSx}>
                  <Controller
                    control={control}
                    name={`splits.${index}.on`}
                    render={({ field }) => (
                      // In its own box: as a grid cell the checkbox itself would be stretched out of square.
                      <Box sx={{ gridArea: 'tick', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                      <CustomCheckbox
                        showText={false}
                        aria-label={`Pay ${charge.number}`}
                        checked={field.value}
                        onChange={(on) => {
                          field.onChange(on);
                          // Ticked: the whole balance, ready to lower. Unticked: nothing is paid on it.
                          setValue(`splits.${index}.amount`, on ? charge.amount : '', { shouldValidate: true });
                        }}
                      />
                      </Box>
                    )}
                  />
                  <Box sx={{ gridArea: 'inv', minWidth: 0 }}>
                    <Typography sx={{ fontSize: 13.5, fontWeight: 600, overflowWrap: 'anywhere' }}>{charge.number}</Typography>
                    <Typography title={`${formatDate(charge.date)} · ${charge.entity} · ${charge.description}`} sx={{ fontSize: 12, color: palette.text.secondary, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {formatDate(charge.date)} · {charge.entity} · {charge.description}
                    </Typography>
                  </Box>
                  <Box sx={{ gridArea: 'bal', textAlign: 'right', fontWeight: 600 }}>
                    <Box sx={pickCaptionSx}>Balance</Box>
                    {money(charge.amount, { symbol: true })}
                  </Box>
                  <Box sx={{ gridArea: 'amt', minWidth: 0 }}>
                    <Box sx={{ ...pickCaptionSx, mb: 0.5 }}>Amount to Pay</Box>
                    <RHFInput<PaymentFormValues>
                      name={`splits.${index}.amount`}
                      control={control}
                      placeholder="0.00"
                      isDecimal
                      allowNegative
                      maxDecimals={2}
                      bgWhite
                      disableField={!split.on}
                      ariaLabel={`Amount to pay on ${charge.number}`}
                      InputProps={{ startAdornment: <InputAdornment position="start">$</InputAdornment> }}
                    />
                  </Box>
                </Box>
              );
            })}
          </Box>
          {error && <Typography role="alert" sx={{ mt: 1, fontSize: 12, color: palette.negative.main }}>{error}</Typography>}
        </>
      )}
    </Box>
  );
}
