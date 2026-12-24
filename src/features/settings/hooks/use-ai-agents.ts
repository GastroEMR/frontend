import { useState } from 'react';
import dayjs from '../../../lib/dayjs';
import { SAMPLE_AI_AGENTS, type AgentMode, type AgentStep, type AiAgent, type StepBy, type Team, type WaitLimit } from '../data/ai-agents';

/** Compared inline so a build on the real API drops the samples: there are no agents there to manage. */
const AGENTS: AiAgent[] = import.meta.env.VITE_USE_DUMMY_DATA === 'true' ? SAMPLE_AI_AGENTS : [];

export const MODE_LABEL: Record<AgentMode, string> = { off: 'Off', staff: 'With staff', autonomous: 'Fully autonomous' };

/** Who does a step in a mode. Fully autonomous takes over the approvals, never the steps only a person may do. */
export function doneBy(step: AgentStep, mode: AgentMode): StepBy {
  if (mode === 'off') return 'person';
  return step.by === 'staff' && mode === 'autonomous' ? 'agent' : step.by;
}

/** The steps that wait for an approval in a mode. */
export const waitingSteps = (agent: AiAgent, mode: AgentMode) => agent.steps.filter((step) => doneBy(step, mode) === 'staff');

/** What last week says about taking the approvals away. `wait` when it is too early for that. */
export function readiness({ week }: AiAgent): { text: string; wait: boolean } {
  if (!week) return { text: 'This agent has not run here yet. We suggest one week with staff first.', wait: true };
  const handled = week.unchanged + week.corrected + week.stopped;
  const facts = `Last 7 days (sample): ${handled} handled, ${week.unchanged} approved with no change, ${week.corrected} corrected by staff, ${week.stopped} sent to a person.`;
  return week.corrected
    ? { text: `${facts} We suggest waiting for a week with no corrections.`, wait: true }
    : { text: facts, wait: false };
}

export interface AgentChoice {
  mode: AgentMode;
  unfinishedTo: Team;
  waitLimit: WaitLimit;
}
type Saved = Record<string, AgentChoice & { savedAt: string }>;

// Kept while the app is open, so leaving Settings and coming back does not undo a change. A refresh starts over.
let kept: Saved = {};

/** How an agent runs right now, for the screen it works on. `staff` where there is no such agent. */
export const modeOf = (id: string): AgentMode => kept[id]?.mode ?? AGENTS.find((agent) => agent.id === id)?.mode ?? 'staff';

/** Every change of mode made since the app opened, for the audit log (`dummy-data/data/settings.ts`). */
export const modeChanges = () => Object.entries(kept).map(([id, { mode, savedAt }]) => ({
  at: savedAt, text: `${AGENTS.find((agent) => agent.id === id)?.name ?? id} set to ${MODE_LABEL[mode]}`,
}));

export function useAiAgents() {
  const [saved, setSaved] = useState(kept);
  return {
    agents: AGENTS.map((agent) => ({ ...agent, ...saved[agent.id] })) as (AiAgent & { savedAt?: string })[],
    save: (id: string, choice: AgentChoice) => {
      kept = { ...kept, [id]: { ...choice, savedAt: dayjs().toISOString() } };
      setSaved(kept);
    },
  };
}
