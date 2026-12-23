import { describe, expect, it } from 'vitest';
import { CollectionStatusEnum, type CollectionCharge } from '../../../../sdk/schemas';
import {
  bucketLabel, canRemoveFromAgency, canSendToAgency, COLLECTION_BUCKET_TONE, COLLECTION_STATUS_LABEL, COLLECTION_STATUS_TONE,
  handOffPlan, pickableCharges, pickedTotal, sentAgencies,
} from './patient-collection-data';

describe('collection labels', () => {
  it.each(Object.values(CollectionStatusEnum))('labels status %s with a tone', (status) => {
    expect(COLLECTION_STATUS_TONE[COLLECTION_STATUS_LABEL[status]]).toBeDefined();
  });

  it('tones every API ageing bucket', () => {
    expect(Object.keys(COLLECTION_BUCKET_TONE)).toEqual(['0-29', '30-44', '45-59', '60-89', '90+']);
    expect(bucketLabel('30-44')).toBe('30–44');
  });
});

describe('agency picking', () => {
  const stint = (email: string, ended: '' | 'moved', sentAt: string) => ({ agency: email, agency_email: email, reference: `CR-${email}`, sent_at: sentAt, ended_at: null, ended });
  const charge = (invoice: string, amount: string, withAgency: boolean, email = '') =>
    ({ invoice, amount, with_agency: withAgency, agency: withAgency ? 'ABC' : '', agency_email: email, agency_history: withAgency ? [stint(email, '', '2026-12-02T10:00:00Z')] : [] }) as CollectionCharge;
  const charges = [charge('a', '60.00', true, 'abc@x.test'), charge('b', '40.00', false), charge('c', '0.00', false)];

  it('anything owed can be sent; an account with the agency can be taken back', () => {
    expect(canSendToAgency({ total: '25.00', status: 'notice_sent' })).toBe(true);
    expect(canSendToAgency({ total: '10.00', status: 'notice_sent' })).toBe(true); // no minimum for the agency
    expect(canSendToAgency({ total: '0.00', status: 'notice_sent' })).toBe(false);
    expect(canSendToAgency({ total: '10.00', status: 'with_agency' })).toBe(true);
    expect(canRemoveFromAgency({ status: 'with_agency' })).toBe(true);
    expect(canRemoveFromAgency({ status: 'notice_sent' })).toBe(false);
  });

  it('offers every invoice with a balance to send, and only the sent ones to remove', () => {
    expect(pickableCharges(charges, 'send').map((c) => c.invoice)).toEqual(['a', 'b']);
    expect(pickableCharges(charges, 'release').map((c) => c.invoice)).toEqual(['a']);
  });

  it('adds up what is ticked', () => {
    expect(pickedTotal(charges, ['a', 'b'])).toBe(100);
    expect(pickedTotal(charges, [])).toBe(0);
  });

  it('tells a resend from a move and from a new invoice', () => {
    const ids = (list: CollectionCharge[]) => list.map((c) => c.invoice);
    const same = handOffPlan(charges, ['a', 'b'], 'ABC@x.test');
    expect([ids(same.resend), ids(same.moved), ids(same.fresh)]).toEqual([['a'], [], ['b']]);
    const other = handOffPlan(charges, ['a', 'b'], 'xyz@x.test');
    expect([ids(other.resend), ids(other.moved), ids(other.fresh)]).toEqual([[], ['a'], ['b']]);
  });

  it('lists each sent agency once, including ones the invoice has since moved on from', () => {
    expect(sentAgencies([...charges, charge('d', '10.00', true, 'ABC@x.test')])).toHaveLength(1);
    const moved = { ...charge('e', '30.00', true, 'new@x.test'), agency_history: [stint('new@x.test', '', '2026-12-05T10:00:00Z'), stint('old@x.test', 'moved', '2026-12-01T10:00:00Z')] } as CollectionCharge;
    expect(sentAgencies([moved]).map((a) => [a.email, a.current])).toEqual([['new@x.test', true], ['old@x.test', false]]);
  });
});
