import { describe, expect, it } from 'vitest';
import { breakMs, duration, runningBreakMs, workedMs, type Shift } from './time-clock-math';

const at = (h: number, m: number) => new Date(2026, 8, 4, h, m);

const shift: Shift = {
  uuid: 's',
  start: at(8, 0),
  end: null,
  notes: '',
  breaks: [
    { uuid: 'b1', start: at(10, 0), end: at(10, 15) },
    { uuid: 'b2', start: at(11, 0), end: null },
  ],
};

describe('time clock math', () => {
  it('worked time excludes every break, running ones included', () => {
    const now = at(11, 30);
    expect(breakMs(shift, now)).toBe(45 * 60000);
    expect(runningBreakMs(shift, now)).toBe(30 * 60000);
    expect(workedMs(shift, now)).toBe((3 * 60 + 30 - 45) * 60000);
  });

  it('counts whole minutes per shift, so the rows add up to the total', () => {
    const sec = (h: number, m: number, s: number) => new Date(2026, 8, 4, h, m, s);
    const a: Shift = { uuid: 'a', start: sec(9, 0, 0), end: sec(11, 39, 50), notes: '', breaks: [] };
    const b: Shift = { uuid: 'b', start: sec(12, 0, 0), end: sec(12, 1, 50), notes: '', breaks: [] };
    const now = sec(13, 0, 0);
    expect(duration(workedMs(a, now))).toBe('2h 39m');
    expect(duration(workedMs(b, now))).toBe('0h 1m');
    expect(duration(workedMs(a, now) + workedMs(b, now))).toBe('2h 40m');
    // 12:50:00–13:10:30 less a 1m40s break = 18m50s → 18 min, i.e. 0.30 h in the CSV, not 0.32.
    const c: Shift = {
      uuid: 'c', start: sec(12, 50, 0), end: sec(13, 10, 30), notes: '',
      breaks: [{ uuid: 'cb', start: sec(13, 0, 0), end: sec(13, 1, 40) }],
    };
    expect(workedMs(c, now)).toBe(18 * 60000);
    expect(breakMs(c, now)).toBe(60000);
  });

  it('formats hours and minutes, never negative', () => {
    expect(duration(253 * 60000)).toBe('4h 13m');
    expect(duration(-5)).toBe('0h 0m');
  });
});
