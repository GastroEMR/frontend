import { msg } from '../../../lib/field-schemas';

/** "Skip & add note": the longest reason a required contact field may be skipped for. */
export const NOTE_MAX = 500;

/** The dialog's note, trimmed — or the sentence that says why it can't be saved. */
export function checkNote(raw: string): { note: string } | { error: string } {
  const note = raw.trim();
  if (!note) return { error: msg.required('Note') };
  if (note.length > NOTE_MAX) return { error: msg.maxLength('Note', NOTE_MAX) };
  return { note };
}
