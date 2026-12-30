import { useEffect, useEffectEvent, useState } from 'react';
import dayjs from '../../../lib/dayjs';
import { DEFAULT_KEEP_DAYS, SAMPLE_SCRIBE_VISITS, type KeepDays, type ScribeSection, type ScribeSentence, type ScribeVisit } from '../data/scribe-data';

/** Compared inline so a build on the real API drops the sample: there is no scribe there to show. */
export const SCRIBE_VISITS: ScribeVisit[] = import.meta.env.VITE_USE_DUMMY_DATA === 'true' ? SAMPLE_SCRIBE_VISITS : [];

/** The design has one conversation, so every clinic visit plays it with its own patient's name. */
export function scribeVisitFor(mrn: string, name: string): ScribeVisit | undefined {
  const [sample] = SCRIBE_VISITS;
  if (!sample) return undefined;
  const [sampleFirst] = sample.patient.split(' ');
  const [first] = name.split(' ');
  return { ...sample, mrn, patient: name, lines: sample.lines.map((line) => ({ ...line, text: line.text.replace(sampleFirst, first) })) };
}

/**
 * Why this visit has no scribe, or nothing. The scribe listens through the room's microphone. On a video visit that
 * hears only the clinician, so half the conversation would be missing from the draft.
 */
export const scribeLock = (mode: string | null | undefined) => (mode === 'telehealth' ? 'The AI scribe is for in-person visits. On a video visit it would hear only you.' : '');

/** How long each line takes to appear: quicker than speech, so a demo does not wait for the whole visit. */
const LINE_MS = 1500;

/** What the clinician said about a sentence the agent was not sure of. */
export type CheckAnswer = 'right' | 'out';

interface ScribeState {
  phase: 'consent' | 'refused' | 'recording' | 'draft';
  /** How many lines were heard before it stopped. */
  heard: number;
  answers: Record<string, CheckAnswer | undefined>;
  /** When the clinician recorded that the patient agreed. */
  consentAt?: string;
}

const FRESH: ScribeState = { phase: 'consent', heard: 0, answers: {} };

/** Only what was heard in full: a recording stopped early drafts nothing from what came after. */
export const heardOnly = (sentences: ScribeSentence[], heard: number) => sentences.filter(({ from }) => from.every((line) => line < heard));

export const draftOf = ({ sections }: ScribeVisit, heard: number): ScribeSection[] => sections
  .map((section) => ({ ...section, sentences: heardOnly(section.sentences, heard) }))
  .filter(({ sentences }) => sentences.length);

/** The lines a section puts into the note, or nothing while a sentence in it still needs the clinician. */
export function linesToCopy({ sentences }: ScribeSection, answers: ScribeState['answers']): string[] | undefined {
  if (sentences.some(({ id, check }) => check && !answers[id])) return undefined;
  return sentences.filter(({ id }) => answers[id] !== 'out').map(({ text }) => text);
}

// Kept while the app is open, so leaving the note does not lose the draft. A refresh starts over.
let kept: Record<string, ScribeState | undefined> = {};
// The practice's setting: one value for every clinician. The backend keeps it for the practice.
let keepDays: KeepDays = DEFAULT_KEEP_DAYS;

/** When an unsigned recording and draft are deleted: the set number of days after the consent, at the end of that day. */
export const deleteOn = (consentAt: string, days: number) => dayjs(consentAt).add(days, 'day').endOf('day');

/**
 * The scribe of one visit. Leaving the page stops the recording; what was heard stays.
 * `draftedAt`: a sample encounter that already has a note opens on the finished draft, consent recorded at that time.
 */
export function useScribe(visit?: ScribeVisit, draftedAt?: string) {
  const [all, setAll] = useState(kept);
  const [listening, setListening] = useState(false);
  // The microphone dropped out: what follows is not heard until the clinician starts it again.
  const [lost, setLost] = useState(false);
  // For this opening of the note only: an unsaved note loses what was copied into it.
  const [copied, setCopied] = useState<string[]>([]);
  const [days, setDays] = useState(keepDays);
  const total = visit?.lines.length ?? 0;
  const first: ScribeState = draftedAt ? { phase: 'draft', heard: total, answers: {}, consentAt: draftedAt } : FRESH;
  const state = (visit && all[visit.mrn]) ?? first;
  const { heard } = state;

  const set = (change: Partial<ScribeState>) => {
    if (!visit) return;
    kept = { ...kept, [visit.mrn]: { ...(kept[visit.mrn] ?? first), ...change } };
    setAll(kept);
  };
  const hear = useEffectEvent(() => {
    set({ heard: heard + 1 });
    if (heard + 1 >= total) setListening(false);
  });
  useEffect(() => {
    if (!listening) return;
    const timer = setTimeout(() => hear(), LINE_MS);
    return () => clearTimeout(timer);
  }, [listening, heard]);

  return {
    ...state,
    listening,
    lost,
    copied,
    keepDays: days,
    setKeepDays: (next: KeepDays) => { keepDays = next; setDays(next); },
    ended: heard >= total,
    record: () => {
      // Recording again after a draft adds sentences to sections already copied: they have to be copied again.
      if (state.phase === 'draft') setCopied([]);
      set({ phase: 'recording', consentAt: state.consentAt ?? dayjs().toISOString() });
      setLost(false);
      setListening(true);
    },
    lose: () => { setListening(false); setLost(true); },
    pause: () => setListening(false),
    stop: () => { setListening(false); setLost(false); set({ phase: 'draft' }); },
    /** The patient said no, before or during: nothing that was heard is kept. */
    refuse: () => { setListening(false); setLost(false); set({ ...FRESH, consentAt: undefined, phase: 'refused' }); },
    askAgain: () => { setCopied([]); set({ ...FRESH, consentAt: undefined }); },
    answer: (id: string, answer?: CheckAnswer) => set({ answers: { ...state.answers, [id]: answer } }),
    markCopied: (field: string) => setCopied((fields) => [...fields, field]),
  };
}

export type ScribeRun = ReturnType<typeof useScribe>;
