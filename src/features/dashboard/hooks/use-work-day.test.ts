import { describe, expect, it } from 'vitest';
import type { WorkDay } from '../../../sdk/schemas';
import { toBlockedSpans, toWorkWindows } from './use-work-day';

const DAY = '2026-08-04';
// Local wall-clock instants, so the expectations hold in any test zone.
const local = (hours: number, minutes = 0, day = 4) => new Date(2026, 7, day, hours, minutes).toISOString();

const body = (overrides: Partial<WorkDay> = {}): WorkDay => ({
  blocks: [
    { start: local(8, 30), end: local(12, 30), location: { uuid: 'l-1', name: 'Fargo', business_unit: 'Clinic' } },
    { start: local(13), end: local(15), location: null },
  ],
  blocked: [{ start: local(0), end: local(23, 59), title: 'CME' }],
  ...overrides,
});

describe('toWorkWindows', () => {
  it('turns UTC instants into minutes of the shown day, with site and unit', () => {
    expect(toWorkWindows(body(), DAY)).toEqual([
      { start: 510, end: 750, site: 'Fargo', businessUnit: 'Clinic' },
      { start: 780, end: 900, site: '', businessUnit: '' },
    ]);
  });

  it('clamps a block that crosses midnight and drops one wholly on another day', () => {
    const crossing = body({
      blocks: [
        { start: local(22), end: local(2, 0, 5), location: null },
        { start: local(9, 0, 5), end: local(10, 0, 5), location: null },
      ],
    });
    expect(toWorkWindows(crossing, DAY)).toEqual([{ start: 1320, end: 1440, site: '', businessUnit: '' }]);
  });

  it('is empty with no body yet', () => {
    expect(toWorkWindows(undefined, DAY)).toEqual([]);
  });
});

describe('toBlockedSpans', () => {
  it('keeps a default all-day block day as 0–1439', () => {
    expect(toBlockedSpans(body(), DAY)).toEqual([{ start: 0, end: 1439, title: 'CME' }]);
  });
});
