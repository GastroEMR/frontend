/**
 * Reminders as a design: the staff's own to-do list. A reminder is not a recall: it sends nothing to the patient or to
 * anyone else, and staff mark it as done. Sample rows only, so it is dropped from every build that uses the real API.
 */
import type { Team } from '../../settings/data/ai-agents';

export interface Reminder {
  id: string;
  /** Days from today. */
  due: number;
  note: string;
  /** The team whose to-do it is. */
  for: Team;
}

export const SAMPLE_REMINDERS: Reminder[] = [
  { id: 'pathology', due: -1, note: 'Ask the lab for the pathology report of Henry Castellano', for: 'Nurse' },
  { id: 'prep', due: 0, note: 'Check that the prep instructions for Rosa Delgado were mailed', for: 'Front desk' },
  { id: 'form', due: 1, note: 'Give Dr. Reed the disability form of George Pemberton to sign', for: 'Front desk' },
  { id: 'card', due: 3, note: 'Ask Aisha Rahman for her new insurance card at the next visit', for: 'Billing' },
  { id: 'results', due: 6, note: 'Review the liver panel of Edward Callahan when it arrives', for: 'Provider' },
];
