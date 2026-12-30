import { useState } from 'react';
import { SAMPLE_REMINDERS, type Reminder } from '../data/reminders-data';

/** Compared inline so a build on the real API drops the samples: no reminders exist there yet. */
export const REMINDERS: Reminder[] = import.meta.env.VITE_USE_DUMMY_DATA === 'true' ? SAMPLE_REMINDERS : [];

export const HAS_REMINDERS = REMINDERS.length > 0;

/** The list as staff see it: open reminders first, each group by due date. `done` holds the ids marked as done. */
export const reminderRows = (reminders: Reminder[], done: Record<string, boolean>) => reminders
  .map((reminder) => ({ ...reminder, done: Boolean(done[reminder.id]) }))
  .sort((a, b) => Number(a.done) - Number(b.done) || a.due - b.due);

// Kept while the app is open, so leaving the tab and coming back does not undo a "done". A refresh starts over.
let kept: Record<string, boolean> = {};

export function useReminders() {
  const [done, setDone] = useState(kept);
  return {
    rows: reminderRows(REMINDERS, done),
    markDone: (id: string) => {
      kept = { ...kept, [id]: true };
      setDone(kept);
    },
  };
}
