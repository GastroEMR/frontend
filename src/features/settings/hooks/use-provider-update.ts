import { useState } from 'react';
import dayjs from '../../../lib/dayjs';
import type { AgentMode } from '../data/ai-agents';
import {
  CHECK_MONTHS, FIELDS, SAMPLE_DIRECTORY, SAMPLE_REFERRING_PROVIDERS, SOURCES, type Contact, type DirectoryProvider, type Field, type ReferringProvider, type Source,
} from '../data/provider-update';

/** Compared inline so a build on the real API drops the samples: there is no provider update agent there. */
const SAMPLE = import.meta.env.VITE_USE_DUMMY_DATA === 'true';
const PROVIDERS: ReferringProvider[] = SAMPLE ? SAMPLE_REFERRING_PROVIDERS : [];
export const DIRECTORY: DirectoryProvider[] = SAMPLE ? SAMPLE_DIRECTORY : [];

export const AGENT_ID = 'provider-update';

/** The day the next check is due: 6 months after the last one. */
export const nextCheck = (lastChecked: string) => dayjs(lastChecked).add(CHECK_MONTHS, 'month').format('YYYY-MM-DD');

/** Two values are the same when only spaces, punctuation or capitals differ: "(614) 555-0142" is "614.555.0142". */
const plain = (value = '') => value.toLowerCase().replace(/[^a-z0-9]/g, '');

/** One field the sources show differently from the record. `agree`: both sources show the same new value. */
export interface Change {
  id: string;
  provider: ReferringProvider;
  field: Field;
  old: string;
  found: Partial<Record<Source, string>>;
  /** The value prepared for the record: the NPI registry's, or the website's when the registry shows nothing new. */
  proposed: string;
  /** Where the proposed value was found. */
  from: Source[];
  agree: boolean;
}

/** The changes the agent prepares for one provider. None for a provider that was not found or has retired. */
export function changesOf(provider: ReferringProvider): Change[] {
  if (provider.result !== 'found') return [];
  return FIELDS.flatMap((field): Change[] => {
    const old = provider[field];
    const found = Object.fromEntries(SOURCES.flatMap((source) => {
      const value = provider.sources?.[source]?.[field];
      return value ? [[source, value]] : [];
    })) as Change['found'];
    const fresh = SOURCES.filter((source) => found[source] && plain(found[source]) !== plain(old));
    if (!fresh.length) return [];
    const proposed = found[fresh[0]]!;
    const from = SOURCES.filter((source) => plain(found[source]) === plain(proposed));
    return [{ id: `${provider.id}:${field}`, provider, field, old, found, proposed, from, agree: from.length === SOURCES.length }];
  });
}

/** What staff, or the agent alone, decided about a change. `value` is what was saved, after any edit. */
export interface Decision { state: 'approved' | 'rejected'; value?: string; at: string }
export type Decisions = Record<string, Decision | undefined>;

/**
 * Where a change stands. With staff, every change waits. Fully autonomous, the agent saves alone only when the NPI
 * registry and the website show the same value. If they do not, staff approve.
 */
export type ChangeState = 'waiting' | 'approved' | 'rejected' | 'alone';
export const changeState = (change: Pick<Change, 'id' | 'agree'>, mode: AgentMode, decisions: Decisions): ChangeState =>
  decisions[change.id]?.state ?? (mode === 'autonomous' && change.agree ? 'alone' : 'waiting');

/** The contact information in force for a provider: the record, with every approved or agent-saved change applied. */
export function contactOf(provider: ReferringProvider, mode: AgentMode, decisions: Decisions): Contact {
  const saved = Object.fromEntries(changesOf(provider).flatMap((change) => {
    const state = changeState(change, mode, decisions);
    if (state === 'approved') return [[change.field, decisions[change.id]?.value ?? change.proposed]];
    return state === 'alone' ? [[change.field, change.proposed]] : [];
  }));
  return { phone: provider.phone, fax: provider.fax, address: provider.address, ...saved };
}

/** Staff called the office of a provider who was not found or has retired: still there, or no longer active. */
export type Call = 'confirmed' | 'inactive';

/** What the provider list says about one provider. */
export type Outcome = 'unchanged' | 'review' | 'updated' | 'call' | 'confirmed' | 'inactive';
export function outcomeOf(provider: ReferringProvider, mode: AgentMode, decisions: Decisions, calls: Record<string, Call | undefined> = {}): Outcome {
  if (provider.result !== 'found') return calls[provider.id] ?? 'call';
  const states = changesOf(provider).map((change) => changeState(change, mode, decisions));
  if (states.includes('waiting')) return 'review';
  return states.some((state) => state === 'approved' || state === 'alone') ? 'updated' : 'unchanged';
}

/** Why an edited value cannot be saved, or nothing. A phone or fax number has 10 digits. */
export function valueLock(field: Field, value: string): string {
  if (!value.trim()) return 'Enter the new value.';
  return field !== 'address' && value.replace(/\D/g, '').length !== 10 ? 'Enter a 10-digit number.' : '';
}

/** The directory within a radius of the office, nearest first, for one specialty or all. */
export const inRadius = (directory: DirectoryProvider[], miles: number, specialty = '') =>
  directory.filter((entry) => entry.miles <= miles && (!specialty || entry.specialty === specialty)).sort((a, b) => a.miles - b.miles);

export const specialtiesOf = (directory: DirectoryProvider[]) => [...new Set(directory.map(({ specialty }) => specialty))].sort();

// Kept while the app is open, so leaving Settings and coming back does not undo a decision. A refresh starts over.
let kept = { providers: PROVIDERS, decisions: {} as Decisions, calls: {} as Record<string, Call | undefined> };

export function useProviderUpdate() {
  const [state, setState] = useState(kept);
  const set = (part: Partial<typeof kept>) => { kept = { ...kept, ...part }; setState(kept); };
  const decide = (id: string, decision: Omit<Decision, 'at'>) => set({ decisions: { ...kept.decisions, [id]: { ...decision, at: dayjs().toISOString() } } });
  return {
    ...state,
    approve: (change: Change, value = change.proposed) => decide(change.id, { state: 'approved', value }),
    reject: (change: Change) => decide(change.id, { state: 'rejected' }),
    /** The result of the phone call staff made. The agent never contacts the office. */
    call: (id: string, result: Call) => set({ calls: { ...kept.calls, [id]: result } }),
    /** A provider picked from the directory joins the list, checked today. One NPI is listed once. */
    addFromDirectory: (entry: DirectoryProvider) => {
      if (kept.providers.some(({ npi }) => npi === entry.npi)) return false;
      set({ providers: [{ ...entry, id: `npi-${entry.npi}`, lastChecked: dayjs().format('YYYY-MM-DD'), result: 'found' }, ...kept.providers] });
      return true;
    },
  };
}
