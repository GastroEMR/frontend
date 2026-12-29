import { useState } from 'react';
import dayjs from '../../../lib/dayjs';

/** A place on the page, in percent of its width and height, so a mark stays put at any zoom. */
export interface Point { x: number; y: number }

export type Mark =
  | ({ id: string; kind: 'note'; text: string } & Point)
  | ({ id: string; kind: 'arrow'; to: Point } & Point);

/** One saved marked-up copy of a page. The original fax is never changed. */
export interface MarkedCopy {
  name: string;
  savedAt: string;
  notes: number;
  arrows: number;
  /** The chart it went to, or nothing while the fax is not filed yet. */
  chart?: string;
}

export const NOTE_MAX = 200;

/** Why a note cannot be added, or nothing. */
export function noteLock(text: string): string {
  if (!text.trim()) return 'Note is required.';
  return text.trim().length > NOTE_MAX ? `Note must be at most ${NOTE_MAX} characters.` : '';
}

/** An arrow needs some length: two clicks on one spot are a slip, not an arrow. */
export const isArrow = (from: Point, to: Point) => Math.hypot(to.x - from.x, to.y - from.y) >= 3;

/** Notes are numbered in the order they were written, so the list under the page matches the pins on it. */
export const noteNumber = (marks: Mark[], id: string) => marks.filter(({ kind }) => kind === 'note').findIndex((mark) => mark.id === id) + 1;

/** Why nothing can be saved, or nothing. */
export const saveLock = (marks: Mark[], unsaved: boolean) => (!marks.length ? 'Add a note or an arrow first.' : unsaved ? '' : 'Nothing has changed since the last saved copy.');

/** What the copy is called in the chart: the day the fax came in, and which copy of it this is. */
export const copyName = (received: string, earlier: number) => `Fax_marked_${dayjs(received).format('YYYYMMDD')}${earlier ? `_v${earlier + 1}` : ''}`;

export function savedCopy(marks: Mark[], received: string, earlier: number, chart?: string): MarkedCopy {
  const notes = marks.filter(({ kind }) => kind === 'note').length;
  return { name: copyName(received, earlier), savedAt: dayjs().toISOString(), notes, arrows: marks.length - notes, chart };
}

interface MarkupState {
  marks: Record<string, Mark[] | undefined>;
  copies: Record<string, MarkedCopy[] | undefined>;
  /** Pages with marks added or removed since their last saved copy. */
  unsaved: Record<string, boolean | undefined>;
}

// Kept while the app is open, so opening a chart and coming back does not lose the marks. A refresh starts over.
let kept: MarkupState = { marks: {}, copies: {}, unsaved: {} };
let count = 0;

/** The marks on one page of one fax. `pageKey` names the fax and the page. */
export function useFaxMarkup(pageKey: string) {
  const [state, setState] = useState(kept);
  const marks = state.marks[pageKey] ?? [];
  const copies = state.copies[pageKey] ?? [];
  const put = (next: Mark[]) => {
    kept = { ...kept, marks: { ...kept.marks, [pageKey]: next }, unsaved: { ...kept.unsaved, [pageKey]: true } };
    setState(kept);
  };
  const id = () => { count += 1; return `mark-${count}`; };
  return {
    marks,
    copies,
    unsaved: Boolean(state.unsaved[pageKey]),
    addNote: (at: Point, text: string) => put([...marks, { id: id(), kind: 'note', ...at, text: text.trim() }]),
    addArrow: (from: Point, to: Point) => put([...marks, { id: id(), kind: 'arrow', ...from, to }]),
    remove: (markId: string) => put(marks.filter((mark) => mark.id !== markId)),
    save: (received: string, chart?: string) => {
      const copy = savedCopy(marks, received, copies.length, chart);
      kept = { ...kept, copies: { ...kept.copies, [pageKey]: [...copies, copy] }, unsaved: { ...kept.unsaved, [pageKey]: false } };
      setState(kept);
      return copy;
    },
  };
}

/** Where the keyboard's mark is after an arrow key: 2% of the page a press, 10% with Shift, never off the page. */
export function nudge({ x, y }: Point, key: string, far = false): Point {
  const step = far ? 10 : 2;
  const [dx, dy] = ({ ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] } as Record<string, number[]>)[key] ?? [0, 0];
  const within = (value: number) => Math.min(100, Math.max(0, value));
  return { x: within(x + dx), y: within(y + dy) };
}
