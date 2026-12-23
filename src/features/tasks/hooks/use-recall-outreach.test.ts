import { describe, expect, it } from 'vitest';
import { PATIENTS, PROVIDERS } from '../../../dummy-data/data/people';
import { RECALL_TYPES } from '../../../dummy-data/data/settings';
import { CLINIC_EMAILS, SAMPLE_DAYS, SAMPLE_OUTREACH } from '../data/recall-outreach-data';
import { batchOf, emailLock, EMPTY_OUTREACH_STATE, HAS_RECALL_OUTREACH, privateWord, progressOf, type OutreachState } from './use-recall-outreach';

const state = (part: Partial<OutreachState> = {}): OutreachState => ({ ...EMPTY_OUTREACH_STATE, ...part });
const patient = (id: string) => SAMPLE_OUTREACH.find((row) => row.id === id)!;
const contacted = batchOf(SAMPLE_OUTREACH, state()).contacted;
const statuses = (day: number, part: Partial<OutreachState> = {}) => contacted.map((row) => progressOf(row, state({ day, ...part })).status);
const count = (list: string[], status: string) => list.filter((row) => row === status).length;

describe('recall outreach agent design', () => {
  it('is not there without the dummy data', () => {
    expect(HAS_RECALL_OUTREACH).toBe(false);
  });

  it('points at patients, providers and recall types the dummy data has', () => {
    SAMPLE_OUTREACH.forEach((row) => {
      const chart = PATIENTS.find(({ mrn }) => mrn === row.mrn);
      expect(chart?.name).toBe(row.name);
      expect(Boolean(chart?.email)).toBe(!row.noEmail);
      // A number staff are told to call is the one on the chart.
      row.stages.flatMap(({ text }) => text.match(/\(555\) 555-\d{4}/) ?? []).forEach((phone) => expect(phone).toBe(chart?.phone));
      row.recalls.forEach(({ type, provider }) => {
        expect(RECALL_TYPES.map(({ name }) => name)).toContain(type);
        expect(PROVIDERS.map(({ name }) => name)).toContain(provider);
      });
    });
  });

  it('contacts only the patients no rule leaves out, and sends one message for two recalls', () => {
    const batch = batchOf(SAMPLE_OUTREACH, state());
    expect([batch.recallCount, batch.people.length, batch.emailed.length, batch.called.length, batch.leftOut.length]).toEqual([12, 11, 7, 1, 3]);
    expect(batch.contacted.filter(({ id }) => id === 'isaac')).toHaveLength(1);
  });

  it('never contacts someone staff unticked or a filter hides', () => {
    expect(batchOf(SAMPLE_OUTREACH, state({ off: { henry: true } })).contacted.map(({ id }) => id)).not.toContain('henry');
    const ibd = batchOf(SAMPLE_OUTREACH, state({ type: 'IBD follow-up' }));
    expect(ibd.contacted.map(({ id }) => id)).toEqual(['aisha', 'yuki']);
  });

  it('keeps what the visit is for out of the emails', () => {
    expect(emailLock(state())).toBe('');
    expect(privateWord({ subject: 'Your Colonoscopy', body: 'Call us.' })).toBe('Colonoscopy');
    expect(emailLock({ emails: { ...CLINIC_EMAILS, second: { subject: 'Time for your screening', body: 'Call us.' } } })).not.toBe('');
    expect(emailLock({ emails: { ...CLINIC_EMAILS, first: { subject: ' ', body: 'Call us.' } } })).not.toBe('');
  });

  it('follows the batch over the three sample days', () => {
    const [first, second, third] = SAMPLE_DAYS.map((day) => statuses(day));
    expect([count(first, 'sent'), count(first, 'call')]).toEqual([6, 2]);
    expect(['booked', 'person', 'call', 'waiting', 'out'].map((status) => count(second, status))).toEqual([3, 1, 2, 1, 1]);
    expect(['booked', 'call', 'noanswer', 'out'].map((status) => count(third, status))).toEqual([5, 1, 1, 1]);
  });

  it('sends nothing after a booking or an opt-out', () => {
    ['george', 'edward', 'yuki'].forEach((id) => {
      expect(progressOf(patient(id), state({ day: 15 })).events.map(({ text }) => text)).not.toContain('Second email sent');
    });
  });

  it('stops the emails with the batch, and leaves the call tasks open', () => {
    expect([count(statuses(0, { halted: true }), 'halted'), count(statuses(0, { halted: true }), 'call')]).toEqual([6, 2]);
  });

  it('shows a logged call from its own day on, in place of the sample', () => {
    const calls = { henry: { result: 'Asked us to stop' as const, day: 8 } };
    expect(progressOf(patient('henry'), state({ day: 0, calls })).status).toBe('call');
    const later = progressOf(patient('henry'), state({ day: 15, calls }));
    expect(later.status).toBe('out');
    expect(later.step).toBe('Call');
    expect(later.events.some(({ text }) => text.includes('booked'))).toBe(false);
  });
});
