import dayjs from '../../../../lib/dayjs';
import { describe, expect, it } from 'vitest';
import { msg } from '../../../../lib/field-schemas';
import { formatMoney } from '../../../../lib/formatters';
import { PlanFrequencyEnum } from '../../../../sdk/schemas';
import {
  newPaymentPlan, PLAN_FREQUENCY_LABEL, paymentPlanSchema, toPaymentPlanCreate, type PaymentPlanFormValues,
} from './payment-plan-schema';

const valid = (patch: Partial<PaymentPlanFormValues> = {}): PaymentPlanFormValues => ({ ...newPaymentPlan(), installment: '50', ...patch });
const messages = (values: PaymentPlanFormValues, balance = 200) => {
  const result = paymentPlanSchema(balance).safeParse(values);
  return result.success ? [] : result.error.issues.map((issue) => issue.message);
};

describe('paymentPlanSchema', () => {
  it('accepts an installment up to the balance', () => {
    expect(messages(valid())).toEqual([]);
    expect(messages(valid({ installment: '200' }))).toEqual([]);
  });

  it('refuses zero and more than the balance', () => {
    expect(messages(valid({ installment: '0' }))).toContain(msg.min('Installment Amount', formatMoney(0.01, { symbol: true })));
    expect(messages(valid({ installment: '200.01' }))).toContain(msg.max('Installment Amount', formatMoney(200, { symbol: true })));
  });

  it('needs a frequency and a start date that is not past', () => {
    expect(messages(valid({ frequency: '' }))).toContain(msg.select('Frequency'));
    expect(messages(valid({ startDate: dayjs().subtract(1, 'day').format('YYYY-MM-DD') }))).toContain(msg.notPast('Start Date'));
  });

  it('labels every frequency', () => {
    for (const frequency of Object.values(PlanFrequencyEnum)) expect(PLAN_FREQUENCY_LABEL[frequency]).toBeTruthy();
  });

  it('sends no card when none is picked', () => {
    expect(toPaymentPlanCreate(valid(), 'patient-uuid')).toMatchObject({ patient: 'patient-uuid', installment_amount: '50', frequency: 'monthly', card: null });
  });
});
