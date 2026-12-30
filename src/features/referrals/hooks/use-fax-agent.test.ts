import { describe, expect, it } from 'vitest';
import { PATIENTS } from '../../../dummy-data/data/people';
import { NEW_CHART, SAMPLE_AGENT_FAXES } from '../data/fax-agent-data';
import { agentStatus, aloneBatch, aloneChoice, aloneRows, filedFor, EMPTY_AGENT_STATE, sendersNow, unseenFaxes, watchedSender, effectsOf, filingSteps, filedTo, HAS_FAX_AGENT, lockReason, readingSteps, referringProviderOf, resultsOf, type AgentState, retypedFax } from './use-fax-agent';

const fax = (id: string) => SAMPLE_AGENT_FAXES.find((row) => row.id === id)!;
const state = (part: Partial<AgentState>): AgentState => ({ ...EMPTY_AGENT_STATE, ...part });
const nora = fax('AGENT-REFERRAL').patients[0];

describe('fax agent design', () => {
  it('is not there without the dummy data', () => {
    expect(HAS_FAX_AGENT).toBe(false);
  });

  it('keeps approval locked until the doubtful field is confirmed and a matching chart is chosen', () => {
    expect(lockReason(nora, state({}))).toBe('Confirm the member ID and choose a chart to continue.');
    expect(lockReason(nora, state({ choice: { nora: NEW_CHART } }))).toBe('Confirm the member ID to continue.');
    expect(lockReason(nora, state({ confirmed: { nora: true } }))).toBe('Choose a chart to continue.');
    expect(lockReason(nora, state({ confirmed: { nora: true }, choice: { nora: '10241' } }))).toContain('that matches');
    expect(lockReason(nora, state({ confirmed: { nora: true }, choice: { nora: NEW_CHART } }))).toBe('');
  });

  it('never offers a new chart for an authorization', () => {
    expect(fax('AGENT-AUTH').patients[0].options.map(({ id }) => id)).not.toContain(NEW_CHART);
  });

  it('proposes nothing when the birth date or the name is missing', () => {
    expect(['AGENT-NO-DOB', 'AGENT-UNREADABLE'].map((id) => agentStatus(fax(id), state({})))).toEqual(['person', 'person']);
  });

  it('approves each patient in a fax on their own', () => {
    const labs = fax('AGENT-LABS');
    expect(agentStatus(labs, state({}))).toBe('review');
    expect(agentStatus(labs, state({ decision: { lucille: 'done' } }))).toBe('part');
    expect(agentStatus(labs, state({ decision: { lucille: 'done', omar: 'done' } }))).toBe('done');
    expect(agentStatus(labs, state({ decision: { lucille: 'dismissed', omar: 'dismissed' } }))).toBe('dismissed');
  });

  it('says a portal invite goes out only once there is an email', () => {
    const typed = state({ choice: { nora: NEW_CHART }, edits: { 'nora.Email': 'nora@example.com' } });
    expect(effectsOf(nora, state({})).join()).toContain('No portal invite goes out');
    expect(effectsOf(nora, typed)).toEqual(expect.arrayContaining(['Creates a chart for Nora Whitfield', 'Saves the email and sends the portal invite']));
    expect(resultsOf(nora, typed)).toContain('Email saved and portal invite sent');
  });

  it('reads a fax that just came in, then has a draft for a chart that exists', () => {
    const reading = fax('AGENT-READING');
    expect(readingSteps(reading).slice(0, 4)).toEqual([1, 2, 3, 4].map((page) => `Reading page ${page} of 4`));
    expect(agentStatus(reading, state({}))).toBe('working');
    expect(agentStatus(reading, state({ read: { 'AGENT-READING': 'now' } }))).toBe('review');
    expect(filingSteps(reading.patients[0], state({ choice: { grace: '10255' } }))[0]).toBe('Opens the chart of Grace Lindqvist, MRN 10255');
    const { name, options, extracted } = reading.patients[0];
    expect(PATIENTS.find(({ mrn }) => mrn === options[0].id)).toMatchObject({ name, dob: extracted.dob });
  });

  it('reads again when the type is changed, and brings advertising back for a person', () => {
    expect(agentStatus(fax('AGENT-REFERRAL'), state({ retyped: { 'AGENT-REFERRAL': 'Authorization' } }))).toBe('working');
    // Read as a type it is not, it goes to a person instead of proposing the first draft again.
    expect(agentStatus(fax('AGENT-REFERRAL'), state({ retyped: { 'AGENT-REFERRAL': 'Authorization' }, read: { 'AGENT-REFERRAL': 'now' } }))).toBe('person');
    expect(agentStatus(fax('AGENT-FILTERED'), state({}))).toBe('filtered');
    expect(agentStatus(fax('AGENT-FILTERED'), state({ restored: { 'AGENT-FILTERED': true } }))).toBe('person');
  });

  it('keeps the match and changes the folder when records are corrected to a lab report', () => {
    const records = fax('AGENT-READING');
    const labs = retypedFax(records, 'Lab report');
    expect(labs.type).toBe('Lab report');
    expect(labs.patients[0].effects.join(' ')).toContain('under Labs');
    expect(agentStatus(labs, state({ retyped: { 'AGENT-READING': 'Lab report' }, read: { 'AGENT-READING': 'now' } }))).toBe('review');
    // A type that needs something the fax does not have changes nothing.
    expect(retypedFax(records, 'Authorization')).toBe(records);
  });

  it('says which chart a filed fax went to, and only once it is filed', () => {
    const done = fax('AGENT-DONE');
    expect(filedTo(done, done.patients[0], state({}))).toBe('10290');
    expect(PATIENTS.some(({ mrn }) => mrn === '10290')).toBe(true);
    expect(filedTo(fax('AGENT-REFERRAL'), nora, state({}))).toBeUndefined();
    expect(filedTo(fax('AGENT-REFERRAL'), nora, state({ decision: { [nora.id]: 'done' }, choice: { [nora.id]: NEW_CHART } }))).toBeUndefined();
  });

  it('creates a chart alone only for a referral with a birth date and no chart that looks similar', () => {
    const clean = fax('AGENT-NEW');
    const [nina] = clean.patients;
    expect(aloneChoice(clean, nina)).toBe(NEW_CHART);
    expect(lockReason(nina, state({ choice: { nina: NEW_CHART } }))).toBe('');
    expect(aloneChoice({ ...clean, type: 'Patient records' }, nina)).toBeUndefined();
    expect(aloneChoice(clean, { ...nina, extracted: { ...nina.extracted, dob: '' } })).toBeUndefined();
    // A chart with the same last name is on offer, and a field is unsure: a person decides.
    expect(lockReason(nora, state({ choice: { nora: '10241' } }))).not.toBe('');
    // No referral is urgent: the sample referrals carry no alert. A fax of another type marked urgent always waits for a person.
    expect(SAMPLE_AGENT_FAXES.filter(({ type }) => type === 'New patient referral').some(({ alert }) => alert)).toBe(false);
    expect(aloneChoice({ ...clean, alert: 'The cover sheet says URGENT.' }, nina)).toBeUndefined();
  });

  it('files alone to the one matching chart, and leaves two possible charts to a person', () => {
    const labs = fax('AGENT-LABS');
    expect(labs.patients.map((patient) => aloneChoice(labs, patient))).toEqual(['10297', '10304']);
    expect(aloneChoice(fax('AGENT-AUTH'), fax('AGENT-AUTH').patients[0])).toBeUndefined();
  });

  it('never files alone a fax from a sender staff keep correcting', () => {
    const auth = fax('AGENT-AUTH');
    expect(watchedSender(auth)).toMatchObject({ corrected: 3 });
    auth.patients.forEach((patient) => expect(aloneChoice(auth, patient)).toBeUndefined());
    expect(watchedSender(fax('AGENT-NEW'))).toBeUndefined();
  });

  it('counts a type staff correct against the sender, and stops filing alone at three', () => {
    const labs = fax('AGENT-LABS');
    expect(sendersNow(EMPTY_AGENT_STATE, SAMPLE_AGENT_FAXES).find(({ number }) => number === labs.number)).toBeUndefined();
    const once = state({ retyped: { [labs.id]: 'Patient records' } });
    expect(sendersNow(once, SAMPLE_AGENT_FAXES).find(({ number }) => number === labs.number)).toMatchObject({ corrected: 1 });
    expect(watchedSender(labs, once, SAMPLE_AGENT_FAXES)).toBeUndefined();
    // Staff's note for a sender is kept with it.
    expect(sendersNow(EMPTY_AGENT_STATE, SAMPLE_AGENT_FAXES).find(({ from }) => from === 'Valley Internal Medicine')?.note).toContain('page 2');
  });

  it('files alone only up to what is left of the daily limit, oldest first', () => {
    const all = aloneBatch(SAMPLE_AGENT_FAXES, EMPTY_AGENT_STATE, 25);
    expect(all.length).toBeGreaterThan(1);
    expect(aloneBatch(SAMPLE_AGENT_FAXES, EMPTY_AGENT_STATE, 1)).toEqual([[...all].sort((a, b) => a.received.localeCompare(b.received))[0]]);
    expect(aloneBatch(SAMPLE_AGENT_FAXES, EMPTY_AGENT_STATE, 0)).toEqual([]);
  });

  it('marks a fax the agent filed alone until a person has looked at it', () => {
    const alone = state({ decision: { nina: 'done' }, choice: { nina: NEW_CHART }, alone: { nina: true } });
    expect(agentStatus(fax('AGENT-NEW'), alone)).toBe('alone');
    expect(unseenFaxes(alone, SAMPLE_AGENT_FAXES)).toBe(1);
    expect(agentStatus(fax('AGENT-NEW'), { ...alone, looked: { nina: '2026-01-05T10:00:00Z' } })).toBe('done');
    // A person approved it: there is nothing to look at afterwards.
    expect(agentStatus(fax('AGENT-NEW'), state({ decision: { nina: 'done' }, choice: { nina: NEW_CHART } }))).toBe('done');
    expect(unseenFaxes(state({}), SAMPLE_AGENT_FAXES)).toBe(0);
  });

  it('gives the review list a row per fax filed alone, with the step that allowed it and no patient name', () => {
    const alone = state({ decision: { nina: 'done' }, choice: { nina: NEW_CHART }, alone: { nina: true }, decidedAt: { nina: '2026-01-05T09:00:00Z' } });
    const [row, ...rest] = aloneRows(alone, SAMPLE_AGENT_FAXES);
    expect(rest).toEqual([]);
    expect(row).toMatchObject({ id: 'AGENT-NEW', step: 'Create a new patient', at: '2026-01-05T09:00:00Z', looked: false });
    expect(row.what).not.toContain(fax('AGENT-NEW').patients[0].name);
    expect(aloneRows({ ...alone, looked: { nina: '2026-01-05T10:00:00Z' } }, SAMPLE_AGENT_FAXES)[0].looked).toBe(true);
  });

  it('lists what is filed to one chart for the scribe, newest first', () => {
    const filed = [{ mrn: '1', received: '2026-01-01T10:00:00Z' }, { mrn: '2', received: '2026-01-03T10:00:00Z' }, { mrn: '1', received: '2026-01-02T10:00:00Z' }] as ReturnType<typeof filedFor>;
    expect(filedFor('1', filed).map(({ received }) => received)).toEqual(['2026-01-02T10:00:00Z', '2026-01-01T10:00:00Z']);
  });

  it('says before approval that a referral goes on the Referral list for a call within 24 hours, with no call task after 3 days', () => {
    for (const patient of [nora, fax('AGENT-NEW').patients[0]]) {
      expect(effectsOf(patient, state({})).join()).toContain('Referral list, marked "Call within 24 hours"');
      expect(effectsOf(patient, state({})).join()).not.toMatch(/3 days|STAT/);
    }
    expect(resultsOf(fax('AGENT-DONE').patients[0], state({})).join()).toContain('Internal referral created on the Referral list');
    // Labs are filed to the chart and stay off the Referral list.
    expect(effectsOf(fax('AGENT-LABS').patients[0], state({})).join()).not.toContain('Referral list');
  });

  it('never files a referral without a referring provider', () => {
    const picked = state({ choice: { nina: NEW_CHART } });
    expect(referringProviderOf(fax('AGENT-NEW').patients[0], picked)).toBe('Dr. Helen Marsh');
    expect(lockReason(fax('AGENT-NEW').patients[0], { ...picked, edits: { 'nina.Referring provider': ' ' } })).toBe('Enter the referring provider to continue.');
    // Filed before the demo started: read from the page.
    expect(referringProviderOf(fax('AGENT-DONE').patients[0], state({}))).toBe('Dr. Ana Whitlock');
  });

  it('files nothing for a fax sent twice or sent to the wrong practice, and leaves both to a person', () => {
    for (const id of ['AGENT-SAME', 'AGENT-MISSENT']) {
      expect(agentStatus(fax(id), state({}))).toBe('person');
      expect(fax(id).patients).toEqual([]);
      expect(fax(id).line).toContain('nothing filed');
    }
  });
});
