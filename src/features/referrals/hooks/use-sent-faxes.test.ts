import { describe, expect, it } from 'vitest';
import { KIND_LABEL, SENT_VIEWS, localNumber, sentBadge, statusSyncMessage } from './use-sent-faxes';

describe('sent faxes', () => {
  it('reads SRFax taking it as Queued and refusing it as Failed', () => {
    expect(sentBadge({ status: 'QUEUED' })).toEqual({ label: 'Queued', tone: 'info' });
    expect(sentBadge({ status: 'FAILED' })).toEqual({ label: 'Failed', tone: 'critical' });
    expect(sentBadge({ status: 'SENT' })).toEqual({ label: 'Sent', tone: 'success' });
  });

  it('says what the status sync found', () => {
    expect(statusSyncMessage({ checked: 0, sent: 0, failed: 0, pending: 0, discovered: 0 })).toBe('Outbox synced — nothing queued to check.');
    expect(statusSyncMessage({ checked: 3, sent: 2, failed: 0, pending: 1, discovered: 2 })).toBe(
      'Outbox synced — 2 sent, 1 still in progress, 2 new from SRFax.',
    );
  });

  it('shows the 10 digits a person dials', () => {
    expect(localNumber('12125550100')).toBe('2125550100');
  });

  it('sends nothing for All, so the default list is unfiltered', () => {
    expect(SENT_VIEWS.find((v) => v.id === 'all')?.params).toEqual({});
  });
});

describe('KIND_LABEL', () => {
  it('never reuses a status word, so a failed fax does not also say Sent', () => {
    const statuses = (['QUEUED', 'SENT', 'FAILED'] as const).map((status) => sentBadge({ status }).label);
    Object.values(KIND_LABEL).forEach((label) => expect(statuses).not.toContain(label));
  });
});
