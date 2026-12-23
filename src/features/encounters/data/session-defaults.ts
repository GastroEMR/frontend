import type { DocValues, SpecSection } from '../types';

/**
 * A card's "Set as default / Use as default" (design: defaults last for the
 * session). Kept in sessionStorage per document + card; storage can be
 * unavailable (private window), so every access is guarded and a failure
 * just means there is no default.
 */
const KEY = (docKey: string, sectionId: string) => `dakota.encounter-default.${docKey}.${sectionId}`;

/** The keys a card's default covers: every answer on it, or the ones the spec lists. */
export function defaultKeys(section: SpecSection): string[] {
  if (Array.isArray(section.defaults)) return section.defaults;
  return section.fields.filter((f) => !f.derived && f.type !== 'lines' && !f.hidden).map((f) => f.key);
}

export function readSessionDefault(docKey: string, sectionId: string): DocValues | null {
  try {
    const raw = window.sessionStorage.getItem(KEY(docKey, sectionId));
    return raw ? (JSON.parse(raw) as DocValues) : null;
  } catch {
    return null;
  }
}

export function writeSessionDefault(docKey: string, section: SpecSection, values: DocValues): DocValues {
  const picked = Object.fromEntries(defaultKeys(section).map((k) => [k, values[k]]));
  try {
    window.sessionStorage.setItem(KEY(docKey, section.id), JSON.stringify(picked));
  } catch {
    /* no storage: the default lasts only until the page closes, which is what the toast promises anyway */
  }
  return picked;
}

/** The toast's scope: the card title, as the design words it. */
export const defaultScope = (section: SpecSection) => section.title;
