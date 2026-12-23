import { describe, expect, it } from 'vitest';
import { msg } from '../../../../lib/field-schemas';
import type { ClaimLine } from '../../../../sdk/schemas';
import { buildTransferSchema, claimRemaining, lineRemaining, toTransferPayload, transferDefaults } from './transfer-to-patient-schema';

const line = (uuid: string, money: Partial<Record<'charge' | 'paid' | 'adjusted' | 'patient_responsibility' | 'transferred_to_patient', string>>) =>
  ({ uuid, charge: '0', paid: '0', adjusted: '0', patient_responsibility: '0', transferred_to_patient: '0', ...money }) as unknown as ClaimLine;

const lines = [
  line('a', { charge: '1200.00', paid: '700.00', adjusted: '300.00', patient_responsibility: '50.00' }),
  line('b', { charge: '300.00', paid: '300.00' }),
  line('c', { charge: '100.00', transferred_to_patient: '40.00' }),
];

describe('remaining balance', () => {
  it('is charge less paid, adjusted, patient share and what already moved — never below zero', () => {
    expect(lines.map(lineRemaining)).toEqual([150, 0, 60]);
    expect(lineRemaining(line('d', { charge: '10', paid: '20' }))).toBe(0);
    expect(claimRemaining(lines)).toBe(210);
  });
});

describe('transfer form', () => {
  const schema = buildTransferSchema(lines.map(lineRemaining));

  it('defaults each line to what it has left', () => {
    expect(transferDefaults(lines).lines.map((row) => row.amount)).toEqual(['150.00', '', '60.00']);
  });

  it('needs a reason and refuses more than a line has left', () => {
    const result = schema.safeParse({ reason: '', lines: [{ line: 'a', amount: '150.01' }, { line: 'b', amount: '' }, { line: 'c', amount: '' }] });
    const messages = result.success ? [] : result.error.issues.map((issue) => [issue.path.join('.'), issue.message]);
    expect(messages).toContainEqual(['reason', msg.required('Reason')]);
    expect(messages).toContainEqual(['lines.0.amount', msg.max('Amount', '150.00')]);
  });

  it('sends only the lines that move money', () => {
    const values = { reason: ' Not covered ', lines: [{ line: 'a', amount: '100.00' }, { line: 'b', amount: '' }, { line: 'c', amount: '0' }] };
    expect(schema.safeParse(values).success).toBe(true);
    expect(toTransferPayload(values)).toEqual({ reason: 'Not covered', lines: [{ line: 'a', amount: '100.00' }] });
  });
});
