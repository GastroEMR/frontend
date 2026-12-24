import { describe, expect, it } from 'vitest';
import { PATIENTS } from '../../../dummy-data/data/people';
import { CATEGORY, SAMPLE_VOICEMAILS } from '../data/voicemail-data';
import { lengthOf } from './use-playback';
import { EMPTY_VOICEMAIL_STATE, HAS_VOICEMAIL, inOrder, sendSteps, textFor, voicemailHistory, voicemailStatus, type VoicemailState } from './use-voicemail';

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
  });

  it('never says in the text what the call was about, and always lets the caller opt out', () => {
    const text = textFor(row('omar'));
    expect(text).toContain('Hi Omar,');
    expect(text).toContain('Reply STOP');
    expect(text).not.toMatch(/follow-up|colonoscopy|results/i);
    expect(sendSteps(row('omar')).join()).toContain('Voicemail_');
  });

  it('writes out a new message first, then waits for approval', () => {
    expect(voicemailStatus(row('omar'), state())).toBe('working');
    const read = { omar: now };
    expect(voicemailStatus(row('omar'), state({ read }))).toBe('review');
    expect(voicemailStatus(row('omar'), state({ read, byPhone: { omar: now } }))).toBe('callback');
    expect(voicemailStatus(row('omar'), state({ read, sent: { omar: now } }))).toBe('sent');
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

  it('gives the length of a message', () => {
    expect(lengthOf(['one two', 'a b c d e f g h i j'])).toBe('0:05');
  });
});
