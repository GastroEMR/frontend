import { describe, expect, it } from 'vitest';
import { SAMPLE_AI_AGENTS } from '../data/ai-agents';
import { connectionsOf, doneBy, lateNote, readiness, reviewOf, roomToday, sampleAlone, waitingSteps, withRules } from './use-ai-agents';

const agent = (id: string) => SAMPLE_AI_AGENTS.find((row) => row.id === id)!;

describe('AI agents design', () => {
  it.each(SAMPLE_AI_AGENTS)('$name: autonomous leaves no approval, and still leaves the person steps to a person', (row) => {
    expect(waitingSteps(row, 'staff').length).toBeGreaterThan(0);
    expect(waitingSteps(row, 'autonomous')).toEqual([]);
    const people = row.steps.filter((step) => step.by === 'person');
    expect(people.length).toBeGreaterThan(0);
    expect(people.map((step) => doneBy(step, 'autonomous'))).toEqual(people.map(() => 'person'));
  });

  it('gives every step taken over, and every step kept back, its rule', () => {
    const steps = SAMPLE_AI_AGENTS.flatMap((row) => row.steps).filter((step) => step.by !== 'agent');
    expect(steps.filter((step) => !step.rule)).toEqual([]);
  });

  it('leaves every step to people while the agent is off', () => {
    expect(new Set(agent('fax').steps.map((step) => doneBy(step, 'off')))).toEqual(new Set(['person']));
  });

  it('shows each connection as working, ending soon or down', () => {
    SAMPLE_AI_AGENTS.forEach((row) => expect(row.connections.length).toBeGreaterThan(0));
    expect(connectionsOf(agent('fax'), {}).map(({ state }) => state)).toEqual(['ok', 'ok']);
    // A sign-in that ends soon is shown before it breaks.
    expect(connectionsOf(agent('voicemail'), {}).map(({ state }) => state)).toContain('soon');
    const down = connectionsOf(agent('fax'), { fax: { name: 'Fax service', since: '2026-01-05T10:00:00Z' } });
    expect(down.map(({ state }) => state)).toEqual(['down', 'ok']);
    expect(down[0].text).toContain('Not answering since');
  });

  it('never shows a vendor with no signed agreement as working', () => {
    expect(connectionsOf(agent('scribe'), {})[0]).toMatchObject({ state: 'unsigned', text: expect.stringContaining('No signed agreement') });
    expect(connectionsOf(agent('fax'), {})[0].text).toContain('Agreement signed 10-14-2026');
    // Part of the EHR itself: there is no vendor to sign with.
    expect(connectionsOf(agent('screening'), {})[0].text).not.toContain('Agreement');
  });

  it('alerts first when nobody looks, then sets the agent back, and stops acting alone at the daily limit', () => {
    expect(lateNote('alerted', { lookWithin: '1 business day' })).toBe('Nobody looked within 1 business day. An administrator was alerted.');
    expect(lateNote('returned', { lookWithin: '4 hours' })).toContain('Set back to With staff by the system');
    expect([roomToday(25, 2), roomToday(10, 10), roomToday(10, 12)]).toEqual([23, 0, 0]);
  });

  it('has the team that gets unfinished items look at work done alone, unless another is chosen', () => {
    expect(reviewOf(agent('fax'))).toEqual({ reviewTo: 'Front desk', lookWithin: '1 business day', dailyLimit: 25 });
    expect(reviewOf({ ...agent('fax'), reviewTo: 'Nurse', lookWithin: '4 hours', dailyLimit: 10 })).toEqual({ reviewTo: 'Nurse', lookWithin: '4 hours', dailyLimit: 10 });
  });

  it('advises waiting after a correction, and for an agent that has never run', () => {
    expect(readiness(agent('fax')).text).toContain('66 handled');
    expect(readiness(agent('fax')).wait).toBe(true);
    expect(readiness(agent('insurance')).wait).toBe(false);
    expect(readiness(agent('voicemail'))).toEqual({ text: expect.stringContaining('has not run here yet'), wait: true });
  });

  it('lists what an agent did alone only once it runs alone, each item with the rule that let it', () => {
    SAMPLE_AI_AGENTS.forEach((agent) => {
      expect(sampleAlone(agent)).toEqual([]);
      const rows = withRules(agent, sampleAlone({ ...agent, mode: 'autonomous' }, {}));
      expect(rows).toHaveLength(agent.aloneSample?.length ?? 0);
      // Every item names a step the agent takes over from staff, so its rule is never empty.
      rows.forEach((row) => {
        expect(agent.steps.find(({ name }) => name === row.step)?.by).toBe('staff');
        expect(row.rule).not.toBe('');
        expect(row.looked).toBe(false);
      });
    });
    const voicemail = SAMPLE_AI_AGENTS.find(({ id }) => id === 'voicemail')!;
    expect(sampleAlone({ ...voicemail, mode: 'autonomous' }, { 'vm-1': '2026-01-05T10:00:00Z' }).map(({ looked }) => looked)).toEqual([true, false]);
  });
});
