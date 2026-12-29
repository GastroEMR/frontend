import { describe, expect, it } from 'vitest';
import { NINA, PATIENTS, PROVIDERS } from '../../../dummy-data/data/people';
import { APPOINTMENT_TYPES } from '../../../dummy-data/data/schedule';
import { RECALL_TYPES } from '../../../dummy-data/data/settings';
import { CLINIC_EMAILS, CLINIC_TEXT, MISSED, MISSED_MAX_DAYS, SAMPLE_DAYS, SAMPLE_OUTREACH, TEXT_LIMIT } from '../data/recall-outreach-data';
import { aloneRows, batchAlone, batchOf, callReason, emailLock, EMPTY_OUTREACH_STATE, HAS_RECALL_OUTREACH, privateWord, progressOf, type OutreachState } from './use-recall-outreach';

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
      const chart = [...PATIENTS, NINA].find(({ mrn }) => mrn === row.mrn);
      expect(chart?.name).toBe(row.name);
      expect(Boolean(chart?.email)).toBe(!row.noEmail);
      // A number staff are told to call is the one on the chart.
      row.stages.flatMap(({ text }) => text.match(/\(555\) 555-\d{4}/) ?? []).forEach((phone) => expect(phone).toBe(chart?.phone));
      row.recalls.forEach(({ type, provider }) => {
        expect(RECALL_TYPES.map(({ name }) => name)).toContain(type);
        expect(PROVIDERS.map(({ name }) => name)).toContain(provider);
      });
      if (row.missed) {
        expect(APPOINTMENT_TYPES.map(({ name }) => name)).toContain(row.missed.visit);
        expect(PROVIDERS.map(({ name }) => name)).toContain(row.missed.provider);
      }
    });
  });

  it('contacts only the patients no rule leaves out, and sends one message for two recalls', () => {
    const batch = batchOf(SAMPLE_OUTREACH, state());
    expect([batch.recallCount, batch.people.length, batch.emailed.length, batch.called.length, batch.leftOut.length]).toEqual([13, 17, 9, 3, 5]);
    expect(batch.contacted.filter(({ id }) => id === 'isaac')).toHaveLength(1);
  });

  it('adds missed visits with no new time to the same batch', () => {
    const batch = batchOf(SAMPLE_OUTREACH, state());
    expect(batch.missedCount).toBe(6);
    // A missed visit and an overdue recall are still one patient, so one message.
    expect(batch.contacted.filter(({ id }) => id === 'aisha')).toHaveLength(1);
    // A missed procedure is a call from a person, never a message.
    expect(batch.called.map(({ id }) => id)).toContain('omar');
    expect(batch.emailed.map(({ id }) => id)).not.toContain('omar');
    expect(progressOf(patient('omar'), state({ day: 15 })).events.map(({ text }) => text).join(' ')).not.toContain('email');
    const missed = batchOf(SAMPLE_OUTREACH, state({ type: MISSED }));
    expect(missed.people.map(({ id }) => id).sort()).toEqual(['aisha', 'beatrice', 'omar', 'philip', 'victor', 'walter']);
    expect([missed.recallCount, missed.missedCount]).toEqual([0, 6]);
    expect(batchOf(SAMPLE_OUTREACH, state({ type: 'IBD follow-up' })).missedCount).toBe(0);
  });

  it('never contacts someone staff unticked or a filter hides', () => {
    expect(batchOf(SAMPLE_OUTREACH, state({ off: { henry: true } })).contacted.map(({ id }) => id)).not.toContain('henry');
    const ibd = batchOf(SAMPLE_OUTREACH, state({ type: 'IBD follow-up' }));
    expect(ibd.contacted.map(({ id }) => id)).toEqual(['aisha', 'yuki']);
  });

  it('starts a batch alone only when it is unstarted, the messages can go out and all of it fits today', () => {
    const { length } = contacted;
    expect(batchAlone(state(), length, SAMPLE_OUTREACH)).toBe(true);
    // Never split: one patient too many and the whole batch waits for staff.
    expect(batchAlone(state(), length - 1, SAMPLE_OUTREACH)).toBe(false);
    expect(batchAlone(state({ approvedAt: '2026-01-05T10:00:00Z' }), length, SAMPLE_OUTREACH)).toBe(false);
    expect(batchAlone(state({ emails: { ...CLINIC_EMAILS, first: { subject: 'Your colonoscopy', body: 'Call us.' } } }), length, SAMPLE_OUTREACH)).toBe(false);
    const done = state({ approvedAt: '2026-01-05T10:00:00Z', alone: true });
    expect(aloneRows(state(), SAMPLE_OUTREACH)).toEqual([]);
    expect(aloneRows(done, SAMPLE_OUTREACH)).toMatchObject([{ what: `Started the weekly batch for ${length} patients`, looked: false }]);
    expect(aloneRows({ ...done, halted: true }, SAMPLE_OUTREACH)[0].looked).toBe(true);
  });

  it('keeps what the visit is for out of the emails', () => {
    expect(emailLock(state())).toBe('');
    expect(privateWord({ subject: 'Your Colonoscopy', body: 'Call us.' })).toBe('Colonoscopy');
    expect(emailLock({ emails: { ...CLINIC_EMAILS, second: { subject: 'Time for your screening', body: 'Call us.' } } })).not.toBe('');
    expect(emailLock({ emails: { ...CLINIC_EMAILS, first: { subject: ' ', body: 'Call us.' } } })).not.toBe('');
    // A field name still in the text was never filled in: the batch does not go out.
    expect(emailLock({ emails: { ...CLINIC_EMAILS, first: { subject: 'A reminder', body: 'Hello [first name], your visit was on [Visit date]. Call us.' } } })).toContain('[Visit date]');
  });

  it('follows the batch over the three sample days', () => {
    const [first, second, third] = SAMPLE_DAYS.map((day) => statuses(day));
    expect([count(first, 'sent'), count(first, 'call')]).toEqual([8, 4]);
    expect(['booked', 'person', 'call', 'waiting', 'out'].map((status) => count(second, status))).toEqual([4, 1, 4, 2, 1]);
    expect(['booked', 'call', 'noanswer', 'out'].map((status) => count(third, status))).toEqual([7, 3, 1, 1]);
  });

  it('sends nothing after a booking or an opt-out', () => {
    ['george', 'edward', 'yuki'].forEach((id) => {
      expect(progressOf(patient(id), state({ day: 15 })).events.map(({ text }) => text)).not.toContain('Second email sent');
    });
  });

  it('stops the emails with the batch, and leaves the call tasks open', () => {
    expect([count(statuses(0, { halted: true }), 'halted'), count(statuses(0, { halted: true }), 'call')]).toEqual([8, 4]);
  });

  it('shows a logged call from its own day on, in place of the sample', () => {
    const calls = { henry: { result: 'Asked us to stop' as const, day: 8 } };
    expect(progressOf(patient('henry'), state({ day: 0, calls })).status).toBe('call');
    const later = progressOf(patient('henry'), state({ day: 15, calls }));
    expect(later.status).toBe('out');
    expect(later.step).toBe('Call');
    expect(later.events.some(({ text }) => text.includes('booked'))).toBe(false);
  });

  it('stops chasing an old missed visit, and calls after a second miss in a row', () => {
    const philip = patient('philip');
    const old = { ...philip, id: 'old', missed: { ...philip.missed!, daysAgo: MISSED_MAX_DAYS + 1 } };
    expect(batchOf([old], state()).leftOut.map(({ leftOut }) => leftOut?.why)).toEqual([`The missed visit is older than ${MISSED_MAX_DAYS} days`]);
    // With a recall too, the patient is contacted for the recall and the old missed visit is dropped.
    const both = batchOf([{ ...old, recalls: patient('aisha').recalls }], state());
    expect(both.contacted.map(({ missed }) => missed)).toEqual([undefined]);
    expect(callReason({ missed: { ...philip.missed!, again: true } })).toBe('Missed two visits in a row');
  });

  it('keeps the text to one message that names no visit', () => {
    expect(CLINIC_TEXT.length).toBeLessThanOrEqual(TEXT_LIMIT);
    expect(privateWord({ subject: '', body: CLINIC_TEXT })).toBe('');
  });
});
