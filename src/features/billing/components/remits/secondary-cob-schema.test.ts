import { describe, expect, it } from 'vitest';
import { msg } from '../../../../lib/field-schemas';
import type { ClaimLine, RemitClaim } from '../../../../sdk/schemas';
import { cobFromEra, leftOver, NO_ADJUSTMENT, secondaryCobSchema, toSecondaryLines, type SecondaryCobValues } from './secondary-cob-schema';

// Cigna's EOB for CLM-000291: 45380 FG billed 950.00, paid 745.00, CO-45 190.00, PR-2 10.00, PR-3 5.00.
const rc = {
  lines: [
    { claim_line: 'l3', paid: '745.00', adjustments: [
      { group: 'CO', code: '45', amount: '190.00' }, { group: 'PR', code: '2', amount: '10.00' }, { group: 'PR', code: '3', amount: '5.00' },
    ] },
    { claim_line: 'l1', paid: '0.00', adjustments: [{ group: 'CO', code: '97', amount: '220.00' }] },
    { claim_line: '', paid: '1.00', adjustments: [] }, // matches none of our lines: not sent
  ],
} as unknown as RemitClaim;
const ours = [
  { uuid: 'l1', procedure_code: '99214', charge: '220.00' },
  { uuid: 'l3', procedure_code: '45380', charge: '950.00' },
] as unknown as ClaimLine[];

const issues = (values: SecondaryCobValues) => {
  const result = secondaryCobSchema.safeParse(values);
  return result.success ? [] : result.error.issues.map((i) => [i.path.join('.'), i.message]);
};

describe('cobFromEra', () => {
  it('bills the secondary the charge less CO-45 and carries every other adjustment as it came', () => {
    const values = cobFromEra(rc, ours, '2026-12-02');
    expect(values.lines.map((l) => l.code)).toEqual(['45380', '99214']);
    const [line] = values.lines;
    expect(line).toMatchObject({ claimLine: 'l3', charge: '760.00', notSent: 'CO-45 $190.00', paid: '745.00', paidDate: '2026-12-02' });
    expect(line.adjustments).toEqual([{ group: 'PR', code: '2', amount: '10.00' }, { group: 'PR', code: '3', amount: '5.00' }]);
    expect(leftOver(line)).toBe(0);
    expect(issues(values)).toEqual([]);
  });
});

describe('secondaryCobSchema', () => {
  const base = () => cobFromEra(rc, ours, '2026-12-02');

  it('refuses a line that does not balance, with what is left over', () => {
    const values = base();
    values.lines[0].adjustments[0].amount = '5.00';
    expect(issues(values)).toEqual([['lines.0.leftOver', 'Charge − primary paid − adjustments must be $0.00 ($5.00 left over).']]);
  });

  it('refuses a CO-45 typed back in, and needs each adjustment complete', () => {
    const values = base();
    values.lines[0].adjustments.push({ group: 'co', code: '45', amount: '0.00' }, { group: '', code: '', amount: 'x' });
    expect(issues(values)).toEqual([
      ['lines.0.adjustments.2.code', 'CO-45 is not sent to the secondary; it comes off the charge. Remove it.'],
      ['lines.0.adjustments.3.group', msg.select('Group')],
      ['lines.0.adjustments.3.code', msg.required('Reason')],
      ['lines.0.adjustments.3.amount', msg.invalid('Amount')],
    ]);
  });

  it('needs an adjustment on a line the primary paid $0.00 (Claim.MD PHS01-06)', () => {
    const values = base();
    values.lines[1].adjustments = []; // CLM-000292's 99214: $220 billed, Cigna paid nothing and gave no reason
    expect(issues(values)).toEqual([
      ['lines.1.adjustments', NO_ADJUSTMENT],
      ['lines.1.leftOver', 'Charge − primary paid − adjustments must be $0.00 ($220.00 left over).'],
    ]);
    values.lines[1].adjustments.push({ group: 'CO', code: '97', amount: '220.00' });
    expect(issues(values)).toEqual([]);
  });

  it('needs the primary paid amount', () => {
    const values = base();
    values.lines[1].paid = '';
    expect(issues(values)).toContainEqual(['lines.1.paid', msg.required('Primary Paid')]);
  });
});

describe('toSecondaryLines', () => {
  it('is the API body: amounts to two places, reasons upper case, a blank date as null', () => {
    const values = base2();
    expect(toSecondaryLines(values)[0]).toEqual({
      claim_line: 'l3', primary_paid: '745.00', primary_paid_date: null,
      primary_adjustments: [{ group: 'PR', code: '2', amount: '10.00' }, { group: 'PR', code: 'B1', amount: '5.00' }],
    });
  });
  function base2() {
    const values = cobFromEra(rc, ours, null);
    values.lines[0].adjustments[1].code = 'b1';
    values.lines[0].paid = '745';
    return values;
  }
});
