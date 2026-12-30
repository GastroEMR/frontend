import { describe, expect, it } from 'vitest';
import dayjs from '../../../lib/dayjs';
import { NEW_CHART, SAMPLE_AGENT_FAXES } from '../data/fax-agent-data';
import { SAMPLE_REFERRALS, type ListedReferral } from '../data/referral-list-data';
import { EMPTY_AGENT_STATE, type AgentState } from './use-fax-agent';
import { callMark, canClose, conversionByProvider, EMPTY_REFERRAL_LIST, HAS_REFERRAL_LIST, listedReferrals, referralsFromFaxes, referralStatus } from './use-referral-list';

const NOW = dayjs('2026-12-30T12:00:00Z');
const agent = (part: Partial<AgentState>): AgentState => ({ ...EMPTY_AGENT_STATE, ...part });
const call = (at: string) => ({ at, by: 'Front desk', result: 'No answer' });
const row = (part: Partial<ListedReferral>): ListedReferral => ({
  id: 'r', patient: 'Pat Doe', dob: '1970-01-01', phone: '', referringProvider: 'Dr. A', office: 'Office', reason: '', received: '2026-12-30T08:00:00Z', reachOuts: [], ...part,
});

describe('referral list design', () => {
  it('is not there without the dummy data', () => {
    expect(HAS_REFERRAL_LIST).toBe(false);
  });

  it('creates an internal referral only from a referral fax that is filed, with its referring provider', () => {
    // Filed before the demo starts: one referral. The referrals waiting for approval are not on the list yet.
    expect(referralsFromFaxes(SAMPLE_AGENT_FAXES, agent({}))).toMatchObject([{ patient: 'Isaac Thornton', referringProvider: 'Dr. Ana Whitlock', office: 'Hillcrest Primary Care', reachOuts: [] }]);
    const filed = agent({ decision: { nina: 'done', lucille: 'done', omar: 'done' }, choice: { nina: NEW_CHART } });
    // Filing a referral adds a row. Filing labs adds none.
    expect(referralsFromFaxes(SAMPLE_AGENT_FAXES, filed).map(({ patient }) => patient).sort()).toEqual(['Isaac Thornton', 'Nina Sorensen']);
    // A fax sent twice, or one with no birth date, is never filed and makes no second referral.
    expect(referralsFromFaxes(SAMPLE_AGENT_FAXES, filed).filter(({ patient }) => patient === 'Isaac Thornton')).toHaveLength(1);
  });

  it('never has a referral without a referring provider', () => {
    for (const { referringProvider } of listedReferrals(EMPTY_REFERRAL_LIST, agent({ decision: { nora: 'done', nina: 'done' } }), SAMPLE_AGENT_FAXES, SAMPLE_REFERRALS)) expect(referringProvider).not.toBe('');
  });

  it('marks every referral "Call within 24 hours" from the fax, the same for all, and "Call overdue" once they passed', () => {
    expect(callMark(row({}), NOW)).toEqual({ label: 'Call within 24 hours', tone: 'info' });
    expect(callMark(row({ received: '2026-12-29T11:00:00Z' }), NOW)).toEqual({ label: 'Call overdue', tone: 'warning' });
    // Nothing once a call is made, a visit is scheduled or the referral is closed.
    expect(callMark(row({ received: '2026-12-29T11:00:00Z', reachOuts: [call('2026-12-30T09:00:00Z')] }), NOW)).toBeUndefined();
    expect(callMark(row({ appointment: '2027-01-05T10:00:00Z' }), NOW)).toBeUndefined();
    expect(callMark(row({ closed: '2026-12-30T10:00:00Z' }), NOW)).toBeUndefined();
  });

  it('is Scheduled once an appointment date is on it, and can be closed with "No reply" only after the 3rd reach-out', () => {
    const calls = ['2026-12-28T10:00:00Z', '2026-12-29T10:00:00Z', '2026-12-30T10:00:00Z'].map(call);
    expect(referralStatus(row({}))).toBe('New');
    expect(referralStatus(row({ appointment: '2027-01-05T10:00:00Z' }))).toBe('Scheduled');
    expect(referralStatus(row({ closed: '2026-12-30T10:00:00Z' }))).toBe('Closed: No reply');
    expect(canClose(row({ reachOuts: calls.slice(0, 2) }))).toBe(false);
    expect(canClose(row({ reachOuts: calls }))).toBe(true);
    expect(canClose(row({ reachOuts: calls, appointment: '2027-01-05T10:00:00Z' }))).toBe(false);
    expect(canClose(row({ reachOuts: calls, closed: '2026-12-30T11:00:00Z' }))).toBe(false);
  });

  it('adds what the front desk recorded to the sample rows, newest referral first', () => {
    const [sample] = SAMPLE_REFERRALS;
    const state = { ...EMPTY_REFERRAL_LIST, reachOuts: { [sample.id]: [call('2026-12-30T09:00:00Z')] }, appointment: { [sample.id]: '2027-01-05T10:00:00Z' } };
    const rows = listedReferrals(state, agent({}), [], SAMPLE_REFERRALS);
    expect(rows.find(({ id }) => id === sample.id)).toMatchObject({ reachOuts: [...sample.reachOuts, call('2026-12-30T09:00:00Z')], appointment: '2027-01-05T10:00:00Z' });
    expect(rows.map(({ received }) => received)).toEqual([...rows.map(({ received }) => received)].sort().reverse());
    // The samples cover every state.
    expect(new Set(listedReferrals(EMPTY_REFERRAL_LIST, agent({}), [], SAMPLE_REFERRALS).map(referralStatus))).toEqual(new Set(['New', 'Scheduled', 'Closed: No reply']));
  });

  it('reports referrals received, scheduled and conversion % by referring provider for the period', () => {
    const rows = [
      row({ referringProvider: 'Dr. A', appointment: '2027-01-05T10:00:00Z' }),
      row({ referringProvider: 'Dr. A' }),
      row({ referringProvider: 'Dr. A', closed: '2026-12-30T10:00:00Z' }),
      row({ referringProvider: 'Dr. B', received: '2026-12-10T08:00:00Z', appointment: '2026-12-15T10:00:00Z' }),
    ];
    expect(conversionByProvider(rows, 7, NOW)).toEqual([{ referringProvider: 'Dr. A', received: 3, scheduled: 1, rate: 33 }]);
    expect(conversionByProvider(rows, 30, NOW)).toEqual([
      { referringProvider: 'Dr. A', received: 3, scheduled: 1, rate: 33 },
      { referringProvider: 'Dr. B', received: 1, scheduled: 1, rate: 100 },
    ]);
    expect(conversionByProvider([], 7, NOW)).toEqual([]);
  });
});
