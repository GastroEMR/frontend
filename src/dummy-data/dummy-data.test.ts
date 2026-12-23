import { beforeAll, describe, expect, it, vi } from 'vitest';
import { dummyFetch } from './index';
import { endpoints } from './fill';

const call = async (method: string, path: string, body?: unknown) => {
  const response = await dummyFetch(path, { method, body: body === undefined ? undefined : JSON.stringify(body) });
  const text = response.headers.get('Content-Type')?.includes('json') ? await response.text() : '';
  return { status: response.status, data: text ? JSON.parse(text) : undefined };
};

beforeAll(() => {
  const store = new Map<string, string>();
  vi.stubGlobal('localStorage', { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v) });
});

describe('dummy data', () => {
  it('signs anyone in, and a "patient" email into the portal', async () => {
    expect((await call('POST', '/api/auth/login/', { email: 'a@example.com' })).data.user.user_type).toBe('provider');
    const patient = await call('POST', '/api/auth/login/', { email: 'patient@example.com' });
    expect(patient.status).toBe(200);
    expect(patient.data.user.user_type).toBe('patient');
    expect((await call('GET', '/api/auth/me/')).data.user_type).toBe('patient');
  });

  it('pages, searches and filters a list', async () => {
    const first = (await call('GET', '/api/patients/?page=1&page_size=5')).data;
    const second = (await call('GET', '/api/patients/?page=2&page_size=5')).data;
    expect(first.results).toHaveLength(5);
    expect(second.results[0].uuid).not.toBe(first.results[0].uuid);
    expect((await call('GET', '/api/patients/?search=whitfield')).data.count).toBe(1);
    const severe = (await call('GET', '/api/complications/?complication_type=perforation')).data.results;
    expect(severe.length).toBeGreaterThan(0);
    expect(severe.every((row: { complication_type: string }) => row.complication_type === 'perforation')).toBe(true);
  });

  it('keeps what is added, edited and deleted', async () => {
    const made = await call('POST', '/api/inventory/medications/', { name: 'Test drug', start_count: 3 });
    expect(made.status).toBe(201);
    const path = `/api/inventory/medications/${made.data.uuid}/`;
    await call('PATCH', path, { start_count: 9 });
    expect((await call('GET', path)).data).toMatchObject({ name: 'Test drug', start_count: 9 });
    expect((await call('DELETE', path)).status).toBe(204);
    expect((await call('GET', path)).status).toBe(404);
  });

  it('books an appointment with the names behind its uuids', async () => {
    const { data: { results: [patient] } } = await call('GET', '/api/patients/');
    const { data: { results: [provider] } } = await call('GET', '/api/settings/availability/providers/');
    const { data } = await call('POST', '/api/scheduling/appointments/', { patient: patient.uuid, provider: provider.uuid, start_datetime: '2030-01-07T15:00:00Z', end_datetime: '2030-01-07T15:30:00Z', timezone: 'America/Chicago' });
    expect(data.patient.name).toBe(`${patient.first_name} ${patient.last_name}`);
    expect(data.status.system_code).toBe('scheduled');
    expect(data.duration_minutes).toBe(30);
  });

  it('refuses an endpoint the API does not have', async () => {
    expect((await call('GET', '/api/nothing-here/')).status).toBe(404);
  });

  it('names the calendar provider by uuid, as the provider options do', async () => {
    const providers = (await call('GET', '/api/settings/practice/users/?page_size=200')).data.results.map((u: { uuid: string }) => u.uuid);
    const { results } = (await call('GET', '/api/scheduling/appointments/calendar/')).data;
    expect(results.length).toBeGreaterThan(0);
    expect(results.every((a: { provider: string }) => providers.includes(a.provider))).toBe(true);
  });

  it('shows one\'s own shifts unless everyone is asked for', async () => {
    const people = async (query: string) => new Set((await call('GET', `/api/timeclock/shifts/${query}`)).data.map((s: { employee: { uuid: string } }) => s.employee.uuid)).size;
    expect(await people('')).toBe(1);
    expect(await people('?user=all')).toBeGreaterThan(1);
  });

  it('lists a newly added staff member, and the signed-in user stays the same', async () => {
    const before = (await call('GET', '/api/settings/practice/users/me/')).data.uuid;
    const { data } = await call('POST', '/api/settings/practice/staff/', { first_name: 'Demo', last_name: 'Person', email: 'demo@example.com' });
    expect((await call('GET', '/api/settings/practice/users/?search=demo%20person')).data.results[0].full_name).toBe('Demo Person');
    expect((await call('GET', `/api/settings/practice/staff/${data.uuid}/`)).data.email).toBe('demo@example.com');
    expect((await call('GET', '/api/settings/practice/users/me/')).data.uuid).toBe(before);
  });

  it('confirms a save and a delete in words, for the toast', async () => {
    const macros = '/api/settings/documents/macros/';
    const added = await call('POST', macros, { name: '.demo', description: 'Demo' });
    expect(added.data.message).toBe('Saved successfully.');
    const row = (await call('GET', `${macros}?search=.demo`)).data.results[0];
    expect(row.created_by_name).toBeTruthy();
    expect((await call('DELETE', `${macros}${row.uuid}/`)).data.message).toBe('Deleted successfully.');
    expect((await call('GET', `${macros}?search=.demo`)).data.count).toBe(0);
  });

  it('answers every read endpoint of the SDK', async () => {
    const broken: string[] = [];
    for (const [method, route] of endpoints) {
      if (method !== 'GET') continue;
      const { status } = await call('GET', route.replace(/:\w+/g, 'x')).catch(() => ({ status: 500 }));
      if (status !== 200 && status !== 404) broken.push(`${status} ${route}`);
    }
    expect(broken).toEqual([]);
  });
});
