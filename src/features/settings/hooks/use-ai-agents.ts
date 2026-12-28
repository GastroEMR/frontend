import { useState } from 'react';
import dayjs from '../../../lib/dayjs';
import {
  DEFAULT_DAILY_LIMIT, DEFAULT_LOOK_WITHIN, SAMPLE_AI_AGENTS, SAMPLE_VENDORS, WARN_DAYS, type AgentConnection, type AgentMode, type AgentStep, type AiAgent, type AloneItem, type StepBy, type Team,
  type WaitLimit,
} from '../data/ai-agents';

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

/** Fully autonomous: who looks at what the agent did alone, how soon, and how much it may do alone in a day. */
export interface AgentReview { reviewTo: Team; lookWithin: WaitLimit; dailyLimit: number }

/** The review settings in force. Unless chosen otherwise, the team that gets the unfinished items also looks. */
export const reviewOf = (agent: Pick<AiAgent, 'unfinishedTo' | 'reviewTo' | 'lookWithin' | 'dailyLimit'>): AgentReview => ({
  reviewTo: agent.reviewTo ?? agent.unfinishedTo,
  lookWithin: agent.lookWithin ?? DEFAULT_LOOK_WITHIN,
  dailyLimit: agent.dailyLimit ?? DEFAULT_DAILY_LIMIT,
});

/** A connection shown as failed in this demo, by agent: which one, and since when. */
export type Broken = Record<string, { name: string; since: string }>;

export interface ConnectionRow extends AgentConnection { state: 'ok' | 'soon' | 'down' | 'unsigned'; text: string }

/** Each connection of an agent as the page shows it. Down comes first in importance, then a missing agreement, then a sign-in that ends soon. */
export function connectionsOf(agent: Pick<AiAgent, 'id' | 'connections'>, down: Broken): ConnectionRow[] {
  return agent.connections.map((connection) => {
    const failed = down[agent.id]?.name === connection.name ? down[agent.id] : undefined;
    if (failed) return { ...connection, state: 'down', text: `Not answering since ${dayjs(failed.since).format('hh:mm A')}. ${connection.stops}` };
    const vendor = SAMPLE_VENDORS.find(({ name }) => name === connection.name);
    if (vendor && !vendor.signed) return { ...connection, state: 'unsigned', text: `No signed agreement with this vendor. It would see: ${vendor.sees.toLowerCase()}. No real patient data goes to it until one is signed.` };
    const worked = `${vendor ? `Agreement signed ${vendor.signed} by the ${vendor.by!.toLowerCase()}. ` : ''}Last worked ${connection.lastOk} min ago`;
    if (connection.endsIn !== undefined && connection.endsIn <= WARN_DAYS) return { ...connection, state: 'soon', text: `Sign-in ends in ${connection.endsIn} days. Renew it before then. ${worked}` };
    return { ...connection, state: 'ok', text: connection.quietAfter ? `${worked}. An alert goes out if nothing arrives for ${connection.quietAfter} in opening hours` : worked };
  });
}

export interface AgentChoice extends AgentReview {
  mode: AgentMode;
  unfinishedTo: Team;
  waitLimit: WaitLimit;
}
type Saved = Record<string, AgentChoice & { savedAt: string; bySystem?: boolean }>;

/**
 * Work done alone that nobody looked at in time, as this demo shows it. First the administrator is alerted. After
 * twice the time the agent is set back to With staff, by the system and not by a person.
 */
export type Late = 'alerted' | 'returned';
export const lateNote = (late: Late, { lookWithin }: Pick<AgentReview, 'lookWithin'>) => (late === 'alerted'
  ? `Nobody looked within ${lookWithin}. An administrator was alerted.`
  : `Set back to With staff by the system: nobody looked within twice ${lookWithin}.`);

/** How much of the day's limit is left for acting alone. Past it the agent goes on preparing and staff approve. */
export const roomToday = (limit: number, aloneToday: number) => Math.max(0, limit - aloneToday);

// Kept while the app is open, so leaving Settings and coming back does not undo a change. A refresh starts over.
let kept: Saved = {};
let broken: Broken = {};
let late: Record<string, Late> = {};

/** Whether nobody looked at this agent's own work in time, for the screen it works on. */
export const lateOf = (id: string): Late | undefined => late[id];

/** The agent's connection that is down right now, for the banner on the screen it works on. */
export function brokenOf(id: string): ConnectionRow | undefined {
  const agent = AGENTS.find((row) => row.id === id);
  return agent && connectionsOf(agent, broken).find(({ state }) => state === 'down');
}

/** How an agent runs right now, for the screen it works on. `staff` where there is no such agent. */
export const modeOf = (id: string): AgentMode => kept[id]?.mode ?? AGENTS.find((agent) => agent.id === id)?.mode ?? 'staff';

/** Every change of mode made since the app opened, for the audit log (`dummy-data/data/settings.ts`). */
export const modeChanges = () => Object.entries(kept).map(([id, { mode, savedAt, bySystem }]) => ({
  at: savedAt, text: `${AGENTS.find((agent) => agent.id === id)?.name ?? id} set to ${MODE_LABEL[mode]}${bySystem ? ' by the system: nobody looked at its work in time' : ''}`,
}));

/** A row of the review list in Settings > AI Agents: what the agent did alone, and the rule that let it. */
export interface AloneRow extends AloneItem { rule: string }

/** Gives each item the rule of the step it took over. The rule is the agent's own, so it is written once. */
export const withRules = (agent: Pick<AiAgent, 'steps'>, items: AloneItem[]): AloneRow[] =>
  items.map((item) => ({ ...item, rule: agent.steps.find(({ name }) => name === item.step)?.rule ?? '' }));

// When the app was opened: the sample items are a little older than that.
const OPENED = dayjs();
let lookedAt: Record<string, string> = {};

/**
 * What an agent with no acting-alone screen of its own would have finished today: nothing until it is saved as Fully
 * autonomous. The fax and insurance agents have real items on their own screens instead.
 */
export function sampleAlone({ aloneSample = [], mode }: Pick<AiAgent, 'aloneSample' | 'mode'>, looked: Record<string, string> = lookedAt): AloneItem[] {
  if (mode !== 'autonomous') return [];
  return aloneSample.map((item, at) => ({ ...item, at: OPENED.subtract(35 * (at + 1), 'minute').toISOString(), looked: Boolean(looked[item.id]) }));
}

export function useAiAgents() {
  const [saved, setSaved] = useState(kept);
  const [looked, setLooked] = useState(lookedAt);
  const [down, setDown] = useState(broken);
  const [overdue, setOverdue] = useState(late);
  const agents = AGENTS.map((agent) => ({ ...agent, ...saved[agent.id] })) as (AiAgent & { savedAt?: string; bySystem?: boolean })[];
  return {
    down,
    late: overdue,
    /** This demo's switch for "nobody looked": the first press alerts, the second sets the agent back to With staff. */
    showLate: (id: string): Late => {
      const next: Late = late[id] === 'alerted' ? 'returned' : 'alerted';
      late = { ...late, [id]: next };
      setOverdue(late);
      const agent = agents.find((row) => row.id === id);
      if (next === 'returned' && agent) {
        kept = { ...kept, [id]: { mode: 'staff', unfinishedTo: agent.unfinishedTo, waitLimit: agent.waitLimit, ...reviewOf(agent), savedAt: dayjs().toISOString(), bySystem: true } };
        setSaved(kept);
      }
      return next;
    },
    /** This demo's switch: show a connection as failed, or working again with no name. */
    setBroken: (id: string, name?: string) => {
      const rest = Object.fromEntries(Object.entries(broken).filter(([key]) => key !== id));
      broken = name ? { ...rest, [id]: { name, since: dayjs().toISOString() } } : rest;
      setDown(broken);
    },
    agents,
    looked,
    /** A person has seen one sample item an agent did alone. */
    look: (id: string) => { lookedAt = { ...lookedAt, [id]: dayjs().toISOString() }; setLooked(lookedAt); },
    save: (id: string, choice: AgentChoice) => {
      // A person decided again: the late mark is answered.
      late = Object.fromEntries(Object.entries(late).filter(([key]) => key !== id));
      setOverdue(late);
      kept = { ...kept, [id]: { ...choice, savedAt: dayjs().toISOString() } };
      setSaved(kept);
    },
  };
}
