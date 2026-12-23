import { beforeEach, describe, expect, it } from 'vitest';
import type { SpecSection } from '../types';
import { defaultKeys, readSessionDefault, writeSessionDefault } from './session-defaults';

const store = new Map<string, string>();
beforeEach(() => {
  store.clear();
  Object.defineProperty(globalThis, 'window', {
    value: { sessionStorage: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v) } },
    configurable: true,
  });
});

const card: SpecSection = {
  id: 'plan', title: 'Assessment and plan', columns: 2, defaults: ['asa', 'plannedSedation'],
  fields: [
    { key: 'asa', type: 'select', label: 'ASA' },
    { key: 'plannedSedation', type: 'select', label: 'Planned sedation' },
    { key: 'hpi', type: 'textarea', label: 'HPI' },
  ],
};

describe('session defaults', () => {
  it('covers only the listed keys, or every answer on the card', () => {
    expect(defaultKeys(card)).toEqual(['asa', 'plannedSedation']);
    expect(defaultKeys({ ...card, defaults: true })).toEqual(['asa', 'plannedSedation', 'hpi']);
  });

  it('round-trips the covered answers and leaves the patient text out', () => {
    expect(readSessionDefault('pre-op', 'plan')).toBeNull();
    writeSessionDefault('pre-op', card, { asa: 'ASA II', plannedSedation: 'MAC', hpi: 'Rectal bleeding' });
    expect(readSessionDefault('pre-op', 'plan')).toEqual({ asa: 'ASA II', plannedSedation: 'MAC' });
  });
});
