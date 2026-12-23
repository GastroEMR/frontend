import { describe, expect, it } from 'vitest';
import { NEW_CHART, SAMPLE_AGENT_FAXES } from '../data/fax-agent-data';
import { agentStatus, EMPTY_AGENT_STATE, effectsOf, HAS_FAX_AGENT, lockReason, resultsOf, type AgentState } from './use-fax-agent';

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

  it('reads again when the type is changed, and brings advertising back for a person', () => {
    expect(agentStatus(fax('AGENT-STAT'), state({ retyped: { 'AGENT-STAT': 'Authorization' } }))).toBe('working');
    expect(agentStatus(fax('AGENT-FILTERED'), state({}))).toBe('filtered');
    expect(agentStatus(fax('AGENT-FILTERED'), state({ restored: { 'AGENT-FILTERED': true } }))).toBe('person');
  });
});
