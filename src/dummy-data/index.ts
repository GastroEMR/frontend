/**
 * Dummy data: with `VITE_USE_DUMMY_DATA=true` every API call is answered here,
 * in the browser, and nothing reaches the network. `api/client.ts` is the only
 * caller; the SDK, the hooks and the screens do not know the difference.
 *
 * To change what a screen shows, edit its file in `./data`. Edits made in the
 * app last until the page is refreshed.
 */
import { answer, DummyError, register } from './server';
import type { Row } from './fill';
import { auth } from './data/auth';
import { billing } from './data/billing';
import { chart } from './data/chart';
import { chat } from './data/chat';
import { complications } from './data/complications';
import { encounters } from './data/encounters';
import { inventory } from './data/inventory';
import { leads } from './data/leads';
import { patients } from './data/patients';
import { portal } from './data/portal';
import { practice } from './data/practice';
import { referrals } from './data/referrals';
import { reports } from './data/reports';
import { schedule } from './data/schedule';
import { settings } from './data/settings';
import { tasks } from './data/tasks';
import { fileAt } from './data/files';

[
  auth, practice, settings, patients, chart, leads, schedule, encounters, complications,
  tasks, chat, referrals, inventory, billing, reports, portal,
].forEach(register);

async function bodyOf(body: unknown): Promise<Row> {
  if (typeof body === 'string') {
    try {
      const parsed: unknown = JSON.parse(body);
      return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed as Row : { items: parsed };
    } catch {
      return {};
    }
  }
  if (body instanceof FormData || body instanceof URLSearchParams) return Object.fromEntries(body.entries());
  return {};
}

const json = (status: number, value: unknown) =>
  new Response(JSON.stringify(value), { status, headers: { 'Content-Type': 'application/json' } });

export async function dummyFetch(path: string, init: { method: string; body?: BodyInit | null }): Promise<Response> {
  const url = new URL(path, 'http://dummy');
  const file = init.method === 'GET' ? fileAt(url) : undefined;
  if (file) return file;
  try {
    const { status, data } = answer(init.method, url.pathname, url.searchParams, await bodyOf(init.body));
    if (data instanceof Response) return data;
    return data === undefined || status === 204 || status === 205 ? new Response(null, { status: 204 }) : json(status, data);
  } catch (error) {
    if (error instanceof DummyError) return json(error.status, { detail: error.message });
    throw error;
  }
}
