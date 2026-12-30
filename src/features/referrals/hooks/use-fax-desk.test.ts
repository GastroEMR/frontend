import { describe, expect, it } from 'vitest';
import { ME } from '../data/fax-desk-data';
import { bucketCounts, bucketLock, bucketOf, deskShows, dueOf, HAS_FAX_DESK, inDeskView, START_DESK, workByLock, workDays, type DeskState } from './use-fax-desk';

const TODAY = '2026-12-29'; // a Tuesday
const state = (items: DeskState['items'], buckets = START_DESK.buckets): DeskState => ({ ...START_DESK, items, buckets });
const labs = { id: 'labs', type: 'Lab report' as const };

describe('fax desk design', () => {
  it('is not there without the dummy data', () => {
    expect(HAS_FAX_DESK).toBe(false);
  });

  it('puts a fax in the bucket of its type until staff move it', () => {
    expect(bucketOf(labs, state({}))).toBe('Lab results');
    expect(bucketOf({ id: 'scan', type: 'Imaging report' }, state({}))).toBe('Imaging');
    expect(bucketOf(labs, state({ labs: { bucket: 'Other' } }))).toBe('Other');
  });

  it('starts with the buckets the client named and follows what staff teach under Fax types', () => {
    expect(START_DESK.buckets).toEqual(['Referrals', 'Lab results', 'Imaging', 'Records', 'Insurance', 'Other']);
    const taught: DeskState = { ...START_DESK, types: { ...START_DESK.types, 'Lab report': { bucket: 'Records', team: 'MA' } } };
    expect(bucketOf(labs, taught)).toBe('Records');
    // A fax staff moved by hand stays where they put it.
    expect(bucketOf(labs, { ...taught, items: { labs: { bucket: 'Other' } } })).toBe('Other');
  });

  it('offers today first and skips the weekend', () => {
    expect(workDays('2027-01-01', 3).map(({ label }) => label)).toEqual(['Today', 'Mon 01-04', 'Tue 01-05']);
    expect(workDays(TODAY, 2).map(({ value }) => value)).toEqual(['2026-12-29', '2026-12-30']);
  });

  it('says when work is late, due today or due later', () => {
    expect(dueOf('2026-12-28', TODAY)).toEqual({ label: 'Overdue', tone: 'critical' });
    expect(dueOf(TODAY, TODAY)?.label).toBe('Due today');
    expect(dueOf('2026-12-30', TODAY)?.label).toBe('Due tomorrow');
    expect(dueOf('2027-01-04', TODAY)?.label).toBe('Due 01-04');
    expect(dueOf(undefined, TODAY)).toBeUndefined();
  });

  it('never lets an urgent fax be put off', () => {
    expect(workByLock('2026-12-30', TODAY, true)).toBe('An urgent fax has to be worked today.');
    expect(workByLock(TODAY, TODAY, true)).toBe('');
    expect(workByLock('2026-12-30', TODAY, false)).toBe('');
  });

  it('keeps late work on the Due today list and drops finished work from every list', () => {
    expect(inDeskView({ to: ME, workBy: '2026-12-28' }, 'dueToday', TODAY, false)).toBe(true);
    expect(inDeskView({ to: ME, workBy: '2026-12-30' }, 'dueToday', TODAY, false)).toBe(false);
    expect(inDeskView({ to: ME, workBy: TODAY }, 'mine', TODAY, true)).toBe(false);
    expect(inDeskView(undefined, 'nobody', TODAY, false)).toBe(true);
    expect(inDeskView({ to: 'taylor' }, 'nobody', TODAY, false)).toBe(false);
  });

  it('filters the queue by bucket and by desk view together', () => {
    const desk = state({ labs: { to: ME, workBy: TODAY } });
    expect(deskShows(labs, false, desk, 'all', '', TODAY)).toBe(true);
    expect(deskShows(undefined, false, desk, 'all', '', TODAY)).toBe(true);
    expect(deskShows(undefined, false, desk, 'mine', '', TODAY)).toBe(false);
    expect(deskShows(labs, false, desk, 'mine', 'Lab results', TODAY)).toBe(true);
    expect(deskShows(labs, false, desk, 'mine', 'Referrals', TODAY)).toBe(false);
  });

  it('refuses an empty, too long or repeated bucket name', () => {
    expect(bucketLock('  ', START_DESK.buckets)).toBe('Bucket Name is required.');
    expect(bucketLock('lab results', START_DESK.buckets)).toBe('Bucket Name already exists.');
    expect(bucketLock('x'.repeat(31), START_DESK.buckets)).toContain('at most 30');
    expect(bucketLock('Prior auth', START_DESK.buckets)).toBe('');
  });

  it('counts the faxes in each bucket', () => {
    const counts = bucketCounts([labs, { id: 'ref', type: 'New patient referral' }], state({}));
    expect([counts['Lab results'], counts.Referrals, counts.Imaging]).toEqual([1, 1, 0]);
  });
});
