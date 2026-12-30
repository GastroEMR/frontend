import { describe, expect, it } from 'vitest';
import { TEAMS } from '../../settings/data/ai-agents';
import { SAMPLE_REMINDERS } from '../data/reminders-data';
import { HAS_REMINDERS, reminderRows } from './use-reminders';

describe('reminders list design', () => {
  it('is not there without the dummy data', () => {
    expect(HAS_REMINDERS).toBe(false);
  });

  it('gives every reminder a note and a team it is for', () => {
    expect(SAMPLE_REMINDERS).toHaveLength(5);
    SAMPLE_REMINDERS.forEach((row) => {
      expect(row.note.trim()).not.toBe('');
      expect(TEAMS).toContain(row.for);
    });
  });

  it('lists open reminders by due date, and the done ones after them', () => {
    expect(reminderRows(SAMPLE_REMINDERS, {}).map(({ id }) => id)).toEqual(['pathology', 'prep', 'form', 'card', 'results']);
    const rows = reminderRows(SAMPLE_REMINDERS, { pathology: true });
    expect(rows.map(({ id }) => id)).toEqual(['prep', 'form', 'card', 'results', 'pathology']);
    expect(rows.filter(({ done }) => done).map(({ id }) => id)).toEqual(['pathology']);
  });
});
