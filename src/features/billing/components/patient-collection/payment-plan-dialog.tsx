import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Box, Typography } from '@mui/material';
import {
  CustomButton, CustomDialog, CustomLabel, LookupDeniedHint, compactDialogBodySx, compactDialogFooterSx, compactDialogSx,
} from '../../../../components/common';
import { RHFDatePicker, RHFInput, RHFSelect, RHFTextArea } from '../../../../components/common/rhf-wrappers';
import { formatMoney } from '../../../../lib/formatters';
import { palette } from '../../../../theme/palette';
import { useCollectionActions } from '../../hooks/use-collections';
import { usePatientCards } from '../../hooks/use-payments';
import { apiMessage } from '../billing-format';
import {
  newPaymentPlan, PLAN_FREQUENCY_LABEL, paymentPlanSchema, toPaymentPlanCreate, type PaymentPlanFormValues,
} from './payment-plan-schema';

const FREQUENCIES = Object.entries(PLAN_FREQUENCY_LABEL).map(([value, label]) => ({ value, label }));

/**
 * Start Payment Plan on the patient's whole current balance. Installments are
 * ordinary payments taken later; the card is kept for autopay once Stripe is in.
 */
export default function PaymentPlanDialog({ patient, onClose, onStarted }: {
  patient: { uuid: string; name: string; total: string };
  onClose: () => void;
  onStarted: (message: string) => void;
}) {
  const balance = Number(patient.total);
  const { startPlan } = useCollectionActions();
  const cards = usePatientCards(patient.uuid);
  const [failure, setFailure] = useState<string | null>(null);
  const { control, handleSubmit, formState: { isSubmitting } } = useForm<PaymentPlanFormValues>({
    resolver: zodResolver(paymentPlanSchema(balance)),
    defaultValues: newPaymentPlan(),
  });

  const submit = handleSubmit(async (values) => {
    setFailure(null);
    try {
      const { data } = await startPlan.mutateAsync({ data: toPaymentPlanCreate(values, patient.uuid) });
      onClose();
      onStarted(`Payment plan started for ${patient.name}: ${formatMoney(Number(data.installment_amount), { symbol: true })} ${PLAN_FREQUENCY_LABEL[data.frequency].toLowerCase()}.`);
    } catch (e) {
      setFailure(apiMessage(e));
    }
  });

  return (
    <CustomDialog open title={`Start Payment Plan — ${patient.name}`} onClose={() => !isSubmitting && onClose()} width={{ xs: '95vw', sm: 560 }} sx={compactDialogSx}>
      <Box component="form" noValidate onSubmit={(e) => { e.preventDefault(); void submit(); }}>
        <Box sx={{ ...compactDialogBodySx, display: 'flex', flexDirection: 'column', gap: 1.5 }}>
          <Typography sx={{ fontSize: 14 }}>
            Plan total: <strong>{formatMoney(balance, { symbol: true })}</strong> — the patient's current balance.
          </Typography>
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 1.5 }}>
            <Box>
              <CustomLabel label="Installment Amount" isRequired />
              <RHFInput<PaymentPlanFormValues> name="installment" control={control} placeholder="0.00" isDecimal bgWhite />
            </Box>
            <Box>
              <CustomLabel label="Frequency" isRequired />
              <RHFSelect<PaymentPlanFormValues> name="frequency" control={control} placeholder="Select" items={FREQUENCIES} enableDeselect={false} bgWhite />
            </Box>
            <Box>
              <CustomLabel label="Start Date" isRequired />
              <RHFDatePicker<PaymentPlanFormValues> name="startDate" control={control} disablePast bgWhite />
            </Box>
            <Box>
              <CustomLabel label="Card on File" />
              <RHFSelect<PaymentPlanFormValues>
                name="card"
                control={control}
                placeholder="Select"
                items={cards.options.map((card) => ({ value: card.code, label: card.label }))}
                isDisabled={!cards.options.length}
                bgWhite
              />
              {cards.denied && <LookupDeniedHint thing="the patient's saved cards" />}
            </Box>
          </Box>
          <Box>
            <CustomLabel label="Note" />
            <RHFTextArea<PaymentPlanFormValues> name="note" control={control} placeholder="Terms agreed with the patient" minRow={2} maxLength={2000} />
          </Box>
          {failure && <Typography role="alert" sx={{ fontSize: 13, color: palette.negative.main }}>{failure}</Typography>}
        </Box>
        <Box sx={compactDialogFooterSx}>
          <CustomButton variant="outline" disabled={isSubmitting} onClick={onClose}>Cancel</CustomButton>
          <CustomButton type="submit" loading={isSubmitting}>Start Plan</CustomButton>
        </Box>
      </Box>
    </CustomDialog>
  );
}
