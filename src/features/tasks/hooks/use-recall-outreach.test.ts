import { describe, expect, it } from 'vitest';
import { NINA, PATIENTS, PROVIDERS } from '../../../dummy-data/data/people';
import { APPOINTMENT_TYPES } from '../../../dummy-data/data/schedule';
import { RECALL_TYPES } from '../../../dummy-data/data/settings';
import { CLINIC_TEXT, MISSED, MISSED_MAX_DAYS, SAMPLE_DAYS, SAMPLE_OUTREACH, TEXT_LIMIT } from '../data/recall-outreach-data';
import { aloneRows, batchAlone, batchOf, callReason, EMPTY_OUTREACH_STATE, HAS_RECALL_OUTREACH, pcpFax, privateWord, progressOf, textLock, type OutreachState } from './use-recall-outreach';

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
    expect([batch.recallCount, batch.people.length, batch.texted.length, batch.called.length, batch.leftOut.length]).toEqual([13, 17, 9, 2, 6]);
    expect(batch.contacted.filter(({ id }) => id === 'isaac')).toHaveLength(1);
  });

  it('adds missed visits with no new time to the same batch', () => {
    const batch = batchOf(SAMPLE_OUTREACH, state());
    expect(batch.missedCount).toBe(6);
    // A missed visit and an overdue recall are still one patient, so one message.
    expect(batch.contacted.filter(({ id }) => id === 'aisha')).toHaveLength(1);
    // A missed procedure is a call from a person, never a message.
    expect(batch.called.map(({ id }) => id)).toContain('omar');
    expect(batch.texted.map(({ id }) => id)).not.toContain('omar');
    expect(progressOf(patient('omar'), state({ day: 15 })).events.map(({ text }) => text).join(' ')).not.toContain('texted');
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
    // Alone only with the wording the practice already approved.
    expect(batchAlone(state({ text: 'Please call us to schedule. Reply STOP to end texts.' }), length, SAMPLE_OUTREACH)).toBe(false);
    const done = state({ approvedAt: '2026-01-05T10:00:00Z', alone: true });
    expect(aloneRows(state(), SAMPLE_OUTREACH)).toEqual([]);
    expect(aloneRows(done, SAMPLE_OUTREACH)).toMatchObject([{ what: `Started the weekly batch for ${length} patients`, looked: false }]);
    expect(aloneRows({ ...done, halted: true }, SAMPLE_OUTREACH)[0].looked).toBe(true);
  });

  it('keeps what the visit is for out of the recall notice', () => {
    expect(textLock(state())).toBe('');
    expect(privateWord('Your Colonoscopy is due. Call us.')).toBe('Colonoscopy');
    expect(textLock({ text: 'Time for your screening. Call us.' })).not.toBe('');
    expect(textLock({ text: ' ' })).not.toBe('');
    expect(textLock({ text: 'x'.repeat(TEXT_LIMIT + 1) })).toContain(String(TEXT_LIMIT));
    // A field name still in the text was never filled in: the batch does not go out.
    expect(textLock({ text: 'Hello [first name], your visit was on [Visit date]. Call us.' })).toContain('[Visit date]');
  });

  it('never calls a recall a reminder, and never sends an email', () => {
    const shown = JSON.stringify([SAMPLE_OUTREACH, CLINIC_TEXT]).toLowerCase();
    expect(shown).not.toContain('remind');
    expect(shown).not.toContain('email');
  });

  it('skips a patient who cannot be texted and leaves the recall for staff', () => {
    const batch = batchOf(SAMPLE_OUTREACH, state());
    expect(batch.leftOut.filter(({ id }) => ['lucille', 'samuel'].includes(id)).map(({ leftOut }) => leftOut?.why)).toEqual(['No mobile number on file', 'Declined recall notices']);
    expect(batch.contacted.map(({ id }) => id)).not.toContain('lucille');
  });

  it('faxes the recall notice to the PCP with the first text, and says so when no PCP is on file', () => {
    const batch = batchOf(SAMPLE_OUTREACH, state());
    expect([batch.faxed.length, batch.noPcp.length]).toEqual([7, 1]);
    const texts = (id: string, day: number) => progressOf(batch.contacted.find((row) => row.id === id)!, state({ day })).events.map(({ text }) => text);
    expect(texts('george', 0)).toEqual(['Recall notice texted to the patient', 'Recall notice faxed to the PCP: Dr. Helen Marsh, fax (555) 555-0171']);
    expect(texts('edward', 0)[1]).toBe('No PCP on file. No fax sent');
    // One fax per recall notice: the second text does not fax again.
    expect(texts('isaac', 15).filter((text) => text.includes('faxed'))).toHaveLength(1);
    // A missed visit with no recall is not a recall notice, and a call task sends nothing.
    expect(pcpFax(patient('philip'))).toBe('');
    expect(texts('omar', 15).join(' ')).not.toContain('PCP');
    // Narrowed to missed visits, a patient's recall is not in the batch, so no fax goes out for it.
    expect(batchOf(SAMPLE_OUTREACH, state({ type: MISSED })).faxed).toEqual([]);
  });

  it('follows the batch over the three sample days', () => {
    const [first, second, third] = SAMPLE_DAYS.map((day) => statuses(day));
    expect([count(first, 'sent'), count(first, 'call')]).toEqual([8, 3]);
    expect(['booked', 'person', 'call', 'waiting', 'out'].map((status) => count(second, status))).toEqual([4, 1, 3, 2, 1]);
    expect(['booked', 'call', 'out'].map((status) => count(third, status))).toEqual([7, 3, 1]);
  });

  it('sends nothing after a booking or an opt-out', () => {
    ['george', 'edward', 'yuki'].forEach((id) => {
      expect(progressOf(patient(id), state({ day: 15 })).events.map(({ text }) => text)).not.toContain('Recall notice texted a second time');
    });
  });

  it('stops the texts with the batch, and leaves the call tasks open', () => {
    expect([count(statuses(0, { halted: true }), 'halted'), count(statuses(0, { halted: true }), 'call')]).toEqual([8, 3]);
  });

  it('shows a logged call from its own day on, in place of the sample', () => {
    const calls = { henry: { result: 'Patient declined the visit' as const, day: 8 } };
    expect(progressOf(patient('henry'), state({ day: 0, calls })).status).toBe('call');
    const later = progressOf(patient('henry'), state({ day: 15, calls }));
    // No visit booked: the front desk closes the recall with a reason.
    expect(later.status).toBe('closed');
    expect(later.text).toContain('Patient declined the visit');
    expect(progressOf(patient('henry'), state({ day: 15, calls: { henry: { result: 'Booked', day: 8 } } })).status).toBe('booked');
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
    expect(privateWord(CLINIC_TEXT)).toBe('');
  });
});
