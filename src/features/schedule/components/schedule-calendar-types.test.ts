import { describe, expect, it } from 'vitest';
import { eventStyle, providerColor, tintOverWhite } from './schedule-calendar-types';

const status = (system_code: string) => ({
  uuid: 's', name: 'Cancelled', background_color: '#FEE2E2', text_color: '#991B1B', system_code,
}) as Parameters<typeof eventStyle>[0]['status'];

describe('eventStyle', () => {
  it('paints every block in its status colour (KAN-1829)', () => {
    const style = eventStyle({ status: status('scheduled') });
    expect([style.fg, style.bg, style.label]).toEqual(['#991B1B', '#FEE2E2', 'Cancelled']);
  });
});

describe('tintOverWhite', () => {
  it('mixes towards white', () => {
    expect(tintOverWhite('#000000', 0.5)).toBe('#808080');
    expect(tintOverWhite('#ff0000', 0)).toBe('#ffffff');
  });
});

describe('providerColor (KAN-2085)', () => {
  const ids = ['p1', 'p2', 'p3'];

  it('gives each provider in the list a different colour', () => {
    const colours = ids.map((id) => providerColor(id, ids));
    expect(new Set(colours).size).toBe(3);
  });

  it('keeps a provider on the same colour whatever else is in view', () => {
    expect(providerColor('p2', ids)).toBe(providerColor('p2', ids));
    expect(providerColor('unknown-uuid', [])).toBe(providerColor('unknown-uuid', ['p1']));
  });
});
