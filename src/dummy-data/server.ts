import dayjs from '../lib/dayjs';
import { endpoints, fill, idOf, remember, type Row } from './fill';
import { ME } from './data/people';

export interface DummyRequest {
  method: string;
  /** The endpoint, as the SDK spells it: `/api/patients/:uuid/`. */
  route: string;
  params: Record<string, string>;
  query: URLSearchParams;
  body: Row;
}

/** Answers one endpoint. The SDK's response type fills in whatever is left out. */
export type Handler = (request: DummyRequest) => unknown;

/** A list endpoint: paging, search, filters and add / edit / delete come free. */
export interface Collection {
  rows: (params: Record<string, string>) => Row[];
  /** The field `date_from` / `date_to` read. */
  date?: string;
  /** A filter that is not simply "this field equals that". Undefined leaves it to the default. */
  match?: (row: Row, name: string, values: string[]) => boolean | undefined;
  /** What the server would add to a new record: a reference number, a first status. */
  make?: (body: Row) => Row;
}

export interface DummyArea {
  lists?: Record<string, Collection>;
  handlers?: Record<string, Handler>;
}

const lists = new Map<string, Collection>();
const handlers = new Map<string, Handler>();
const live = new Map<string, Row[]>();

export function register(area: DummyArea): void {
  Object.entries(area.lists ?? {}).forEach(([route, list]) => lists.set(route, list));
  Object.entries(area.handlers ?? {}).forEach(([route, handler]) => handlers.set(route, handler));
}

/** The rows of a list as they stand now, edits included. */
export function rowsOf(route: string, params: Record<string, string> = {}): Row[] {
  const key = route.replace(/:(\w+)/g, (_, name: string) => params[name] ?? '');
  let rows = live.get(key);
  if (!rows) {
    rows = remember(lists.get(route)?.rows(params) ?? []);
    live.set(key, rows);
  }
  return rows;
}

const routes = endpoints.map(([method, route, response, status]) => ({
  method, route, response, status,
  names: [...route.matchAll(/:(\w+)/g)].map((m) => m[1]),
  pattern: new RegExp(`^${route.replace(/:\w+/g, '([^/]+)')}$`),
}))
  // `/patients/new/` before `/patients/:uuid/`.
  .sort((a, b) => a.names.length - b.names.length);

const NOT_A_FILTER = new Set(['page', 'page_size', 'ordering', 'search', 'timezone', 'date_from', 'date_to']);

const same = (value: unknown, wanted: string): boolean => {
  if (Array.isArray(value)) return value.some((entry) => same(entry, wanted));
  if (value && typeof value === 'object') {
    const ref = value as Row;
    return [ref.uuid, ref.system_code, ref.code].some((v) => String(v) === wanted);
  }
  return String(value) === wanted;
};

function matches(row: Row, query: URLSearchParams, list: Collection): boolean {
  for (const name of new Set(query.keys())) {
    const values = query.getAll(name).flatMap((v) => v.split(',')).filter(Boolean);
    if (!values.length) continue;
    const own = list.match?.(row, name, values);
    if (own === false) return false;
    if (own === true || NOT_A_FILTER.has(name) || row[name] === undefined) continue;
    if (!values.some((wanted) => same(row[name], wanted))) return false;
  }
  if (list.date) {
    const day = row[list.date] ? dayjs(String(row[list.date])).format('YYYY-MM-DD') : '';
    const [from, to] = [query.get('date_from'), query.get('date_to')];
    if ((from && day < from) || (to && day > to)) return false;
  }
  const search = query.get('search')?.trim().toLowerCase();
  return !search || text(row).includes(search);
}

/** Everything readable in a record, for search. */
const text = (value: unknown): string => {
  if (value && typeof value === 'object') {
    return Object.entries(value).filter(([key]) => key !== 'uuid').map(([, v]) => text(v)).join(' ');
  }
  return String(value ?? '').toLowerCase();
};

const sortKey = (value: unknown): string | number => {
  if (typeof value === 'number') return value;
  if (value && typeof value === 'object') return text(value);
  return String(value ?? '').toLowerCase();
};

function sorted(rows: Row[], ordering: string | null): Row[] {
  if (ordering === 'upcoming') {
    // Not over yet, soonest first; then the past, latest first.
    const now = new Date().toISOString();
    const byStart = sorted(rows, 'start_datetime');
    return [...byStart.filter((row) => String(row.end_datetime) >= now), ...byStart.filter((row) => String(row.end_datetime) < now).reverse()];
  }
  const field = ordering?.replace(/^-/, '');
  if (!field || !rows.some((row) => field in row)) return rows;
  const direction = ordering?.startsWith('-') ? -1 : 1;
  return [...rows].sort((a, b) => {
    const [x, y] = [sortKey(a[field]), sortKey(b[field])];
    return (x < y ? -1 : x > y ? 1 : 0) * direction;
  });
}

export class DummyError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export interface Answer {
  status: number;
  /** A value to send as JSON, a `Response` as it is, or undefined for no content. */
  data: unknown;
}

export function answer(method: string, path: string, query: URLSearchParams, body: Row): Answer {
  const found = routes.find((r) => r.method === method && r.pattern.test(path));
  if (!found) throw new DummyError(404, 'Not found.');
  const data = dataFor(found, path, query, body);
  return { status: found.status, data: method === 'GET' || data instanceof Response ? data : confirmed(found, data) };
}

const DONE: Record<string, string> = { DELETE: 'Deleted successfully.', PATCH: 'Updated successfully.', PUT: 'Updated successfully.' };

/** What a save or delete answers with, and the sentence the screen shows for it. */
function confirmed({ method, status, response }: (typeof routes)[number], data: unknown): unknown {
  const reply = data === undefined && status !== 204 ? fill(response, {}) : data;
  const isBlank = reply && typeof reply === 'object' && (reply as Row).message === '';
  return isBlank ? { ...reply, message: DONE[method] ?? 'Saved successfully.' } : reply;
}

function dataFor(found: (typeof routes)[number], path: string, query: URLSearchParams, body: Row): unknown {
  const { method, route, response, names } = found;
  const parts = path.match(found.pattern) ?? [];
  const params = Object.fromEntries(names.map((name, i) => [name, decodeURIComponent(parts[i + 1])]));

  const handler = handlers.get(`${method} ${route}`);
  if (handler) {
    const result = handler({ method, route, params, query, body });
    if (result === undefined && method === 'GET') throw new DummyError(404, 'Not found.');
    return result instanceof Response || result === undefined ? result : fill(response, result);
  }

  const list = lists.get(route);
  if (list && method === 'GET') {
    const all = sorted(rowsOf(route, params).filter((row) => matches(row, query, list)), query.get('ordering'));
    if (typeof response === 'object' && response.a) return fill(response, all);
    const size = Number(query.get('page_size')) || 10;
    const page = Number(query.get('page')) || 1;
    return fill(response, {
      count: all.length,
      next: page * size < all.length ? `?page=${page + 1}` : null,
      previous: page > 1 ? `?page=${page - 1}` : null,
      results: all.slice((page - 1) * size, page * size),
    });
  }
  if (list && method === 'POST') {
    const row = { uuid: idOf(`added-${route}-${rowsOf(route, params).length}-${Date.now()}`), created_at: new Date().toISOString(), created_by_name: ME.full_name, ...body, ...list.make?.(body) };
    const saved = fill(response, row);
    const record = saved && typeof saved === 'object' && !Array.isArray(saved) ? saved as Row : row;
    rowsOf(route, params).unshift(...remember([record]));
    return saved;
  }

  // `/things/:uuid/` and `/things/:uuid/action/`: the last list this path sits under.
  const segments = route.split('/').filter(Boolean);
  for (let end = segments.length - 1; end > 1; end -= 1) {
    const parent = `/${segments.slice(0, end).join('/')}/`;
    if (!segments[end].startsWith(':') || !lists.has(parent)) continue;
    const rows = rowsOf(parent, params);
    const index = rows.findIndex((row) => [row.uuid, row.id].includes(params[segments[end].slice(1)]));
    const isItem = end === segments.length - 1;
    if (index < 0) {
      if (isItem) throw new DummyError(404, 'Not found.');
      break;
    }
    if (isItem && method === 'DELETE') {
      rows.splice(index, 1);
      return undefined;
    }
    if (method === 'PATCH' || (isItem && method !== 'GET')) Object.assign(rows[index], fill(response, { ...rows[index], ...body, updated_at: new Date().toISOString() }));
    if (method === 'DELETE') return undefined;
    // An action on a record (sign, send, resolve…): the record, with what was sent.
    if (isItem || method !== 'GET') return fill(response, { ...rows[index], ...(isItem ? {} : body) });
    break;
  }

  if (method === 'DELETE') return undefined;
  return fill(response, method === 'GET' ? undefined : body);
}
