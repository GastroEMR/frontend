import { useState } from 'react';
import dayjs from '../../../lib/dayjs';
import { TIME_FORMAT } from '../../../lib/formatters';
import type { AgentMode } from '../../settings/data/ai-agents';
import { modeOf } from '../../settings/hooks/use-ai-agents';
import type { KioskBlock } from '../data/chart-summary-data';
import { DONE_ROOM_KIOSK, HISTORY_QUESTIONS, SAMPLE_ROOM_KIOSK, SYMPTOM_QUESTIONS, type KioskAnswers, type KioskQuestion, type RoomKioskVisit } from '../data/room-kiosk-data';

/** Compared inline so a build on the real API drops the sample: there is no kiosk there. */
export const HAS_ROOM_KIOSK = import.meta.env.VITE_USE_DUMMY_DATA === 'true';

/** The sample kiosk state of a visit, by the patient's MRN. */
export const roomKioskFor = (mrn: string | undefined, on = HAS_ROOM_KIOSK): RoomKioskVisit | undefined =>
  (on && mrn ? SAMPLE_ROOM_KIOSK[mrn] ?? DONE_ROOM_KIOSK : undefined);

const lines = (questions: KioskQuestion[], answers: KioskAnswers, yes: string, no: string) => questions
  .filter(({ id }) => answers[id])
  .map(({ id, label }) => `${label}: ${answers[id]!.yes ? `${yes}${answers[id]!.text.trim() ? `. ${answers[id]!.text.trim()}` : ''}` : no}`);

/** The patient's answers as notes: one line per question, in the patient's own words. */
export const kioskNotes = (answers: KioskAnswers): KioskBlock => ({
  history: lines(HISTORY_QUESTIONS, answers, 'changed', 'no change'),
  symptoms: lines(SYMPTOM_QUESTIONS, answers, 'yes', 'no'),
});

/** What the patient page did, and what staff did about it, for one visit. */
export interface KioskState { startedAt?: string; answers?: KioskAnswers; addedAt?: string }

/** The sample visit with what happened in this session on top of it. */
export function withSession(visit: RoomKioskVisit, state: KioskState = {}): RoomKioskVisit {
  if (!state.startedAt) return visit;
  // The patient started again on the tablet: the new answers replace the sample, and they are not checked yet.
  return { markers: { ...visit.markers, kioskStartedAt: dayjs(state.startedAt).format(TIME_FORMAT) }, answers: state.answers };
}

/**
 * Where the notes stand. With staff, the MA checks them and presses "Add to chart". Fully autonomous, the agent
 * transfers them alone. Off, the kiosk asks nothing.
 */
export type KioskStatus = 'none' | 'check' | 'added' | 'alone';
export function kioskStatus(visit: RoomKioskVisit, state: KioskState = {}, mode: AgentMode = 'staff'): KioskStatus {
  const shown = withSession(visit, state);
  if (!shown.answers) return 'none';
  if (shown.addedBy || state.addedAt) return 'added';
  return mode === 'autonomous' ? 'alone' : 'check';
}

/** The notes that are in the chart, for the summary shown to the provider. None before they are added. */
export function chartKiosk(visit: RoomKioskVisit | undefined, state: KioskState = {}, mode: AgentMode = 'staff'): KioskBlock | undefined {
  if (!visit || ['none', 'check'].includes(kioskStatus(visit, state, mode))) return undefined;
  return kioskNotes(withSession(visit, state).answers!);
}

// Kept while the app is open, by visit, so the patient page and the visit note show the same thing. A refresh starts over.
let kept: Record<string, KioskState | undefined> = {};

/** `visit`: the appointment's id, the same on the patient page (`/room-kiosk?visit=`) and on the visit note. */
export function useRoomKiosk(visit: string | undefined) {
  const [all, setAll] = useState(kept);
  const state: KioskState = (visit && all[visit]) || {};
  const set = (next: KioskState) => {
    if (!visit) return;
    kept = { ...kept, [visit]: next };
    setAll(kept);
  };
  return {
    state,
    mode: modeOf('room-kiosk'),
    /** The patient pressed Start on the tablet: the start time is saved, and earlier answers are replaced. */
    start: () => set({ startedAt: dayjs().toISOString() }),
    submit: (answers: KioskAnswers) => set({ ...state, answers }),
    /** The MA checked the notes. */
    addToChart: () => set({ ...state, addedAt: dayjs().toISOString() }),
  };
}

export type RoomKioskRun = ReturnType<typeof useRoomKiosk>;
