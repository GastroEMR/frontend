import { describe, expect, it } from 'vitest';
import { formatDate } from '../../../../lib/formatters';
import { heldTotal, heldVisitText, type HeldVisit } from './held-visits';

const visit = (over: Partial<HeldVisit> = {}): HeldVisit => ({
  appointment: 'a1', start_datetime: '2026-12-22T15:00:00Z', appointment_type: 'Consult', status: 'Scheduled',
  claim_number: 'CLM-000310', claim_status: 'Processed', amount: '25.00', ...over,
});

describe('heldVisitText', () => {
  it('names the visit, its claim and what is held', () => {
    expect(heldVisitText(visit())).toBe(`${formatDate('2026-12-22T15:00:00Z')} Consult (Scheduled) · Claim CLM-000310: Processed · $25.00 held`);
  });

  it('says when the visit has no claim yet', () => {
    expect(heldVisitText(visit({ claim_number: '', claim_status: '' }))).toContain('No claim yet');
  });
});

describe('heldTotal', () => {
  it('adds what every visit holds', () => {
    expect(heldTotal([visit(), visit({ appointment: 'a2', amount: '15.10' })])).toBe(40.1);
    expect(heldTotal([])).toBe(0);
  });
});
