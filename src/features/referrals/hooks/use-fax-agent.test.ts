import { describe, expect, it } from 'vitest';
import { PATIENTS } from '../../../dummy-data/data/people';
import { NEW_CHART, SAMPLE_AGENT_FAXES } from '../data/fax-agent-data';
import { agentStatus, EMPTY_AGENT_STATE, effectsOf, filingSteps, filedTo, HAS_FAX_AGENT, lockReason, readingSteps, resultsOf, type AgentState, retypedFax } from './use-fax-agent';

const fax = (id: string) => SAMPLE_AGENT_FAXES.find((row) => row.id === id)!;
const state = (part: Partial<AgentState>): AgentState => ({ ...EMPTY_AGENT_STATE, ...part });
const nora = fax('AGENT-STAT').patients[0];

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
    expect(agentStatus(fax('AGENT-STAT'), state({ retyped: { 'AGENT-STAT': 'Authorization' } }))).toBe('working');
    // Read as a type it is not, it goes to a person instead of proposing the first draft again.
    expect(agentStatus(fax('AGENT-STAT'), state({ retyped: { 'AGENT-STAT': 'Authorization' }, read: { 'AGENT-STAT': 'now' } }))).toBe('person');
    expect(agentStatus(fax('AGENT-FILTERED'), state({}))).toBe('filtered');
    expect(agentStatus(fax('AGENT-FILTERED'), state({ restored: { 'AGENT-FILTERED': true } }))).toBe('person');
  });

  it('keeps the match and changes the folder when records are corrected to a lab report', () => {
    const records = fax('AGENT-READING');
    const labs = retypedFax(records, 'Lab or imaging report');
    expect(labs.type).toBe('Lab or imaging report');
    expect(labs.patients[0].effects.join(' ')).toContain('under Labs');
    expect(agentStatus(labs, state({ retyped: { 'AGENT-READING': 'Lab or imaging report' }, read: { 'AGENT-READING': 'now' } }))).toBe('review');
    // A type that needs something the fax does not have changes nothing.
    expect(retypedFax(records, 'Authorization')).toBe(records);
  });

  it('says which chart a filed fax went to, and only once it is filed', () => {
    const done = fax('AGENT-DONE');
    expect(filedTo(done, done.patients[0], state({}))).toBe('10290');
    expect(PATIENTS.some(({ mrn }) => mrn === '10290')).toBe(true);
    expect(filedTo(fax('AGENT-STAT'), nora, state({}))).toBeUndefined();
    expect(filedTo(fax('AGENT-STAT'), nora, state({ decision: { [nora.id]: 'done' }, choice: { [nora.id]: NEW_CHART } }))).toBeUndefined();
  });
});
