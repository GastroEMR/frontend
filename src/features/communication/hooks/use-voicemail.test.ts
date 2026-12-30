import { describe, expect, it } from 'vitest';
import { PATIENTS } from '../../../dummy-data/data/people';
import { AGAIN_AFTER, BACKUP_AFTER, CATEGORY, SAMPLE_VOICEMAILS } from '../data/voicemail-data';
import { lengthOf } from './use-playback';
import { aloneRows, closeLock, EMPTY_VOICEMAIL_STATE, HAS_VOICEMAIL, inOrder, sendSteps, textFor, textsAlone, voicemailHistory, voicemailStatus, type VoicemailState } from './use-voicemail';

const row = (id: string) => SAMPLE_VOICEMAILS.find((voicemail) => voicemail.id === id)!;
const state = (part: Partial<VoicemailState> = {}): VoicemailState => ({ ...EMPTY_VOICEMAIL_STATE, ...part });
const now = '2999-01-01T00:00:00.000Z';

describe('voicemail agent design', () => {
  it('is not there without the dummy data', () => {
    expect(HAS_VOICEMAIL).toBe(false);
  });

  it('shows every category of the guide', () => {
    expect(new Set(SAMPLE_VOICEMAILS.map(({ category }) => category))).toEqual(new Set(Object.keys(CATEGORY)));
  });

  it('marks only words that were said, and matches only charts that exist', () => {
    SAMPLE_VOICEMAILS.forEach(({ lines, heard, match, dob }) => {
      heard.forEach((words) => expect(lines.some((line) => line.includes(words))).toBe(true));
      if (match) expect(PATIENTS.find(({ mrn }) => mrn === match.mrn)).toMatchObject({ name: match.name, dob });
    });
  });

  it('drafts a text only for one confirmed chart, on the number that chart has', () => {
    SAMPLE_VOICEMAILS.filter(({ action }) => action === 'text').forEach(({ match, phone, category }) => {
      expect(category).toBe('scheduling');
      expect(PATIENTS.find(({ mrn }) => mrn === match?.mrn)?.phone).toBe(phone);
    });
  });

  it('makes a lead only from a full name and a birth date', () => {
    SAMPLE_VOICEMAILS.filter(({ action }) => action === 'lead').forEach(({ name, dob }) => {
      expect(name.split(' ')).toHaveLength(2);
      expect(dob).not.toBe('');
    });
    expect(row('priscilla').action).toBe('task');
    // A new patient gets a lead and a call-back task.
    expect(voicemailHistory(row('adrian'), state()).map(({ text }) => text)).toContain('The agent created a lead and a call-back task for the front desk');
  });

  it('names the categories as the client does, and changes no insurance from a voicemail', () => {
    expect([CATEGORY.scheduling, CATEGORY.other, CATEGORY.unclear]).toEqual(['A patient wants a visit', 'Not about a visit', 'Unclear']);
    expect(row('unclear').category).toBe('unclear');
    // A new member ID is a task for staff: the agent drafts no text and changes nothing.
    expect(row('george')).toMatchObject({ category: 'other', action: 'task' });
    expect(voicemailStatus(row('george'), state())).toBe('callback');
    expect(aloneRows(state({ read: { omar: now }, sent: { omar: now }, alone: { omar: now } }), SAMPLE_VOICEMAILS)[0].step).toBe('Text a booking link');
  });

  it('never says in the text what the call was about, and always lets the caller opt out', () => {
    const text = textFor(row('omar'));
    expect(text).toContain('Hi Omar,');
    expect(text).toContain('Reply STOP');
    expect(text).not.toMatch(/follow-up|colonoscopy|results/i);
    // The link opens a request that staff confirm, so the text does not promise a booking.
    expect(text).not.toMatch(/\bbook\b/i);
    expect(sendSteps(row('omar')).join()).toContain('Voicemail_');
  });

  it('writes out a new message first, then waits for approval', () => {
    expect(voicemailStatus(row('omar'), state())).toBe('working');
    const read = { omar: now };
    expect(voicemailStatus(row('omar'), state({ read }))).toBe('review');
    expect(voicemailStatus(row('omar'), state({ read, byPhone: { omar: now } }))).toBe('callback');
    expect(voicemailStatus(row('omar'), state({ read, sent: { omar: now } }))).toBe('sent');
  });

  it('sends a text alone only once the message is written out, and only once', () => {
    const read = { omar: now };
    const ids = (part?: Partial<VoicemailState>, room = 25) => textsAlone(SAMPLE_VOICEMAILS, state(part), room).map(({ id }) => id);
    expect(ids()).toEqual([]);
    expect(ids({ read })).toEqual(['omar']);
    expect(ids({ read }, 0)).toEqual([]);
    expect(ids({ read, raised: { omar: now } })).toEqual([]);
    const done = { read, sent: { omar: now }, alone: { omar: now } };
    expect(voicemailStatus(row('omar'), state(done))).toBe('alone');
    expect(voicemailStatus(row('omar'), state({ ...done, looked: { omar: now } }))).toBe('sent');
    expect(voicemailHistory(row('omar'), state(done)).map(({ text }) => text).join()).not.toContain('You approved');
    // Staff asked for a call as well: the text is not sent twice.
    expect(voicemailStatus(row('omar'), state({ ...done, sent: {}, byPhone: { omar: now } }))).toBe('callback');
    expect(ids({ read, alone: { omar: now } })).toEqual([]);
    expect(aloneRows(state(done), SAMPLE_VOICEMAILS)).toMatchObject([{ id: 'omar', looked: false }]);
  });

  it('keeps an urgent message open, and on top, until someone has reached the caller', () => {
    expect(inOrder(SAMPLE_VOICEMAILS, state())[0].id).toBe('victor');
    expect(voicemailStatus(row('victor'), state())).toBe('urgent');
    const accepted = { victor: now };
    expect(voicemailStatus(row('victor'), state({ accepted, missed: { victor: now } }))).toBe('accepted');
    expect(inOrder(SAMPLE_VOICEMAILS, state({ accepted }))[0].id).toBe('victor');
    expect(voicemailStatus(row('victor'), state({ accepted, closed: { victor: now } }))).toBe('done');
    expect(inOrder(SAMPLE_VOICEMAILS, state({ closed: { victor: now } }))[0].id).toBe('omar');
  });

  it('lets staff raise any message to urgent, which stops the text', () => {
    expect(voicemailStatus(row('omar'), state({ read: { omar: now }, raised: { omar: now } }))).toBe('urgent');
  });

  it('alerts the backup only when nobody had accepted in time', () => {
    const texts = (part?: Partial<VoicemailState>) => voicemailHistory(row('victor'), state(part)).map(({ text }) => text).join();
    expect(texts()).toContain('Samuel Ortiz, NP was alerted');
    expect(texts({ accepted: { victor: row('victor').received } })).not.toContain('Samuel Ortiz');
  });

  it('alerts both again, and tells an administrator, when still nobody is calling back', () => {
    expect(AGAIN_AFTER).toBeGreaterThan(BACKUP_AFTER);
    const victor = { ...row('victor'), received: '2020-01-01T10:00:00.000Z' };
    const texts = (accepted?: string) => voicemailHistory(victor, state(accepted ? { accepted: { victor: accepted } } : {})).map(({ text }) => text).join();
    expect(texts()).toContain('an administrator was told');
    expect(texts('2020-01-01T10:15:00.000Z')).not.toContain('an administrator was told');
    expect(texts('2020-01-01T10:15:00.000Z')).toContain('You took the call-back');
  });

  it('closes an urgent message only with what the clinician decided, because the call itself is outside the system', () => {
    expect(closeLock('  ')).not.toBe('');
    expect(closeLock('Sent to the emergency room.')).toBe('');
    const closed = state({ accepted: { victor: now }, closed: { victor: now } });
    const texts = voicemailHistory(row('victor'), closed, { what: 'Told to go to the emergency room', note: 'Bleeding has not stopped.' }).map(({ text }) => text).join();
    expect(texts).toContain('told to go to the emergency room');
    expect(texts).toContain('Phone note saved to the chart');
  });

  it('gives the length of a message', () => {
    expect(lengthOf(['one two', 'a b c d e f g h i j'])).toBe('0:05');
  });
});
