import { describe, expect, it } from 'vitest';
import { codingTooltip, posLabel, deskStatus, encounterPath, generateClaimLabel } from './unbilled-encounters-data';

describe('posLabel', () => {
  it('puts the code first', () => {
    expect(posLabel('Office (11)')).toBe('11 - Office');
    expect(posLabel('Off Campus Outpatient Hospital (19)')).toBe('19 - Off Campus Outpatient Hospital');
  });

  it('shows anything else as stored', () => {
    expect(posLabel('')).toBe('');
    expect(posLabel('Telehealth')).toBe('Telehealth');
  });
});

describe('codingTooltip', () => {
  it('lists every missing item in the tooltip', () => {
    expect(codingTooltip(['A', 'B'])).toBe('Fix the encounter first. Missing: A, B.');
  });
});

describe('encounterPath', () => {
  it('opens a procedure on the encounter route', () => {
    expect(encounterPath({ appointment: 'appt-1', source: 'procedure' })).toBe('/encounters/appt-1');
  });

  it('opens an office visit on the visit-note route', () => {
    expect(encounterPath({ appointment: 'appt-2', source: 'visit' })).toBe('/encounters/visit/appt-2');
  });
});

describe('deskStatus', () => {
  it('is Paid once the desk took the whole bill', () => {
    expect(deskStatus({ bill_amount: '150.00', desk_paid: '150.00' })).toBe('Paid');
    expect(deskStatus({ bill_amount: '150.00', desk_paid: '200.00' })).toBe('Paid');
  });

  it('is Unpaid while anything is left', () => {
    expect(deskStatus({ bill_amount: '150.00', desk_paid: '149.99' })).toBe('Unpaid');
    expect(deskStatus({ bill_amount: '150.00', desk_paid: '0.00' })).toBe('Unpaid');
  });
});

describe('generateClaimLabel', () => {
  it('names the secondary insurance when the primary expired', () => {
    expect(generateClaimLabel({ claim_policy_order: 'SECONDARY' })).toBe('Generate Claim (Secondary)');
  });

  it('stays Generate Claim for the primary (or no policy)', () => {
    expect(generateClaimLabel({ claim_policy_order: 'PRIMARY' })).toBe('Generate Claim');
    expect(generateClaimLabel({ claim_policy_order: '' })).toBe('Generate Claim');
  });
});
