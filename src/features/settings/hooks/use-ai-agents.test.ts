import { describe, expect, it } from 'vitest';
import { SAMPLE_AI_AGENTS } from '../data/ai-agents';
import { doneBy, readiness, waitingSteps } from './use-ai-agents';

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

  it('advises waiting after a correction, and for an agent that has never run', () => {
    expect(readiness(agent('fax')).text).toContain('66 handled');
    expect(readiness(agent('fax')).wait).toBe(true);
    expect(readiness(agent('insurance')).wait).toBe(false);
    expect(readiness(agent('voicemail'))).toEqual({ text: expect.stringContaining('has not run here yet'), wait: true });
  });
});
