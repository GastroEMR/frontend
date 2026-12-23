import type { DocSpec, DocValues } from '../types';
import { isBlank as blank } from './spec-values';

export type DefaultTag = 'fills' | 'answered' | 'differs';
export interface DefaultRow { key: string; label: string; section: string; value: unknown; current: unknown; tag: DefaultTag }

/** 120 saved and "120" typed are the same answer. */
const same = (a: unknown, b: unknown) =>
  Array.isArray(a) || Array.isArray(b) ? JSON.stringify(a) === JSON.stringify(b) : String(a) === String(b);

/**
 * The practice default read against the sheet (design "Preview Default"):
 * each saved answer either fills a blank, matches what is already there, or
 * differs — and Use Default asks before replacing a "differs".
 */
export function compareDefault(spec: DocSpec, saved: DocValues, values: DocValues): DefaultRow[] {
  const rows: DefaultRow[] = [];
  for (const section of spec.sections) {
    for (const field of section.fields) {
      if (!(field.key in saved)) continue;
      const current = values[field.key];
      const tag: DefaultTag = blank(current) ? 'fills' : same(current, saved[field.key]) ? 'answered' : 'differs';
      rows.push({ key: field.key, label: field.label, section: section.title, value: saved[field.key], current, tag });
    }
  }
  return rows;
}

/** The answers Use Default writes: every blank, plus the differing ones only when told to overwrite. */
export function defaultPatch(rows: DefaultRow[], overwrite: boolean): DocValues {
  return Object.fromEntries(rows.filter((r) => r.tag === 'fills' || (overwrite && r.tag === 'differs')).map((r) => [r.key, r.value]));
}

/** How a saved answer reads in the preview. */
export const showValue = (spec: DocSpec, key: string, value: unknown): string => {
  const field = spec.sections.flatMap((s) => s.fields).find((f) => f.key === key);
  const label = (v: unknown) => field?.options?.find((o) => o.value === v)?.label ?? String(v);
  if (Array.isArray(value)) return value.map(label).join(', ');
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  return label(value);
};
