import shapes from './shapes.json';

/** A field's type as `scripts/dummy-shapes.mjs` writes it. */
type Shape = string | {
  t?: string; e?: (string | number)[]; a?: Shape; r?: string; o?: Record<string, Shape>; m?: Shape; null?: 1;
};
export type Row = Record<string, unknown>;

export const endpoints = shapes.endpoints as unknown as [method: string, path: string, response: Shape, status: number][];
const types = shapes.types as unknown as Record<string, Shape | null>;

/** A fixed, valid uuid for a name, so links between records survive a refresh. */
export function idOf(name: string): string {
  let hash = 0x811c9dc5;
  const next = (salt: number) => {
    for (const char of `${salt}${name}`) hash = Math.imul(hash ^ char.charCodeAt(0), 0x01000193) >>> 0;
    return hash.toString(16).padStart(8, '0');
  };
  const [a, b, c, d] = [next(1), next(2), next(3), next(4)];
  return `${a}-${b.slice(0, 4)}-4${b.slice(5)}-8${c.slice(1, 4)}-${c.slice(4)}${d}`;
}

/** Every record with a uuid: a save sends uuids, and the answer names what they point at. */
const known = new Map<string, Row>();
export const remember = <T extends Row>(rows: T[]): T[] => {
  rows.forEach((row) => known.set(String(row.uuid), row));
  return rows;
};
export const find = (uuid: unknown): Row | undefined => known.get(String(uuid));

const now = new Date().toISOString();
let serial = 0;

/** Form definitions, taken whole from the catalogue: a blank `max` there means "no limit", not 0. */
const AS_IS = new Set(['DocSpec', 'ReportOptions']);

/** A value of `shape`: what `value` has, and a plain default for what it lacks. */
export function fill(shape: Shape, value?: unknown, key = '', depth = 0): unknown {
  if (typeof shape === 'string') return value ?? plain(shape, key);
  // A record the sample data says is absent stays absent, as on the API: a task with no patient or no owner (the schema does not mark them nullable).
  if (value === null && shape.r) return null;
  if (value === null || (value === undefined && shape.null)) return shape.null ? null : fill({ ...shape, null: undefined }, undefined, key, depth);
  if (shape.t) return value ?? plain(shape.t, key);
  if (shape.e) return value ?? (shape.e.includes('') ? '' : shape.e[0]);
  if (shape.a) {
    const item = shape.a;
    return Array.isArray(value) ? value.map((entry) => fill(item, entry, '', depth + 1)) : [];
  }
  if (shape.m) return value ?? {};
  if (shape.r) {
    if (value && AS_IS.has(shape.r)) return value;
    const type = types[shape.r];
    if (!type) return value ?? null;
    // A saved uuid where the answer carries the record.
    const record = typeof value === 'string' ? find(value) ?? (value ? { uuid: value } : {}) : value;
    if (record === undefined && depth > 3) return null;
    return fill(type, record, key, depth);
  }
  if (shape.o) {
    const source = (typeof value === 'object' ? value : {}) as Row;
    const filled = Object.entries(shape.o).map(([name, field]) => [name, fill(field, source[name], name, depth + 1)]);
    return { ...source, ...Object.fromEntries(filled) };
  }
  return value ?? null;
}

function plain(kind: string, key: string): unknown {
  if (kind === 'n') return 0;
  if (kind === 'b') return false;
  if (kind === '*') return [];
  if (key === 'uuid' || key === 'id') return idOf(`new-${serial++}`);
  if (key === 'created_at' || key === 'updated_at') return now;
  return '';
}
