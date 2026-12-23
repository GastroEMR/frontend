import dayjs from '../../../../lib/dayjs';
import { z } from 'zod';
import { msg, requiredDate, requiredSelect, requiredShape, text } from '../../../../lib/field-schemas';
import { formatMoney } from '../../../../lib/formatters';
import type { PaymentPlanCreate, PlanFrequencyEnum } from '../../../../sdk/schemas';
import { isMoney } from '../billing-format';

export const PLAN_FREQUENCY_LABEL: Record<PlanFrequencyEnum, string> = {
  weekly: 'Weekly',
  biweekly: 'Every two weeks',
  monthly: 'Monthly',
};

/** Start Payment Plan on the patient's current balance: an installment above zero and no bigger than that balance. */
export const paymentPlanSchema = (balance: number) => z.object({
  installment: requiredShape(isMoney, 'Installment Amount')
    .refine((value) => Number(value) > 0, msg.min('Installment Amount', formatMoney(0.01, { symbol: true })))
    .refine((value) => Number(value) <= balance, msg.max('Installment Amount', formatMoney(balance, { symbol: true }))),
  frequency: requiredSelect('Frequency'),
  startDate: requiredDate('Start Date')
    .refine((value) => !dayjs(value).isBefore(dayjs(), 'day'), msg.notPast('Start Date')),
  card: z.string(),
  note: text('Note', 2000),
});

export type PaymentPlanFormValues = z.infer<ReturnType<typeof paymentPlanSchema>>;

export const newPaymentPlan = (): PaymentPlanFormValues => ({
  installment: '',
  frequency: 'monthly',
  startDate: dayjs().format('YYYY-MM-DD'),
  card: '',
  note: '',
});

export const toPaymentPlanCreate = (values: PaymentPlanFormValues, patient: string): PaymentPlanCreate => ({
  patient,
  installment_amount: values.installment,
  frequency: values.frequency as PlanFrequencyEnum,
  start_date: values.startDate,
  card: values.card || null,
  note: values.note,
});
