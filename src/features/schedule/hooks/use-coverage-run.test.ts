import { describe, expect, it } from 'vitest';
import { SAMPLE_COVERAGE } from '../data/coverage-run-data';
import { aloneEstimates, aloneRows, openWarning, amountOf, coverageLock, coverageStatus, deskLineOf, EMPTY_COVERAGE_STATE, isClinicRule, unseenEstimates, wrongEstimates, wrongLock, HAS_COVERAGE_RUN, lastCheck, shareOf, sharesOf, sourceOf, type CoverageState } from './use-coverage-run';

const visit = (id: string) => SAMPLE_COVERAGE.find((row) => row.id === id)!;
const state = (part: Partial<CoverageState> = {}): CoverageState => ({ ...EMPTY_COVERAGE_STATE, ...part });
const typed = (deductible: string, coinsurance: string, copay: string) => state({ figures: { maya: { deductible, coinsurance, copay } } });

describe('insurance and estimate agent design', () => {
  it('works out the network from the payer answer, and reads the referral and authorization from the clinic rules', () => {
    expect(sourceOf('Deductible left', '$350 of $1,500')).toBeUndefined();
    expect(sourceOf('Copay', '$50 per visit')).toBeUndefined();
    // The client cannot give a full list: the agent works it out, and the contract list is only the fallback.
    expect(sourceOf('Network', 'In network')).toContain("from the payer's answer");
    expect(sourceOf('Network', 'Out of network')).toContain('only the fallback');
    expect(isClinicRule('Network')).toBe(false);
    expect(isClinicRule('Authorization')).toBe(true);
    expect(sourceOf('Primary care referral', 'Not required')).toBe('Clinic rule for this plan');
    expect(sourceOf('Authorization', 'Required, on file')).toBe('Clinic rule for this plan and procedure. Found in the chart');
    expect(sourceOf('Authorization', 'Required, not on file')).toContain('None found');
    // No rule and no answer: a person finds out. Never read as "not required".
    expect(sourceOf('Authorization', 'Payer did not say')).toContain('Billing checks');
  });

  it('is not there without the dummy data', () => {
    expect(HAS_COVERAGE_RUN).toBe(false);
  });

  // The figures the backend's estimate_breakdown() gave for the same payer answers (docs/ai-agents/05, section 8).
  it.each([
    [{ deductible: 0, coinsurance: 20, copay: 50, yearlyMax: 4200 }, 1800, 410],
    [{ deductible: 0, coinsurance: 20, copay: 50, yearlyMax: 250 }, 1800, 250],
    [{ deductible: 0, coinsurance: 20, copay: 50, yearlyMax: 0 }, 1800, 0],
    [{ deductible: 3000, coinsurance: 20, copay: 50, yearlyMax: 8000 }, 1800, 1800],
    [{ deductible: 0, coinsurance: 20, copay: 0, yearlyMax: null }, 2000, 400],
  ])('prices %o', (benefits, price, owes) => {
    expect(shareOf(price, benefits).owes).toBe(owes);
  });

  it('shows both amounts when the visit can be billed two ways, and adds the item paid directly', () => {
    expect(amountOf(visit('daniel'), state())).toBe('$414 to $432');
    expect(amountOf(visit('rosa'), state())).toBe('$85');
  });

  it('never shows an amount it does not know', () => {
    for (const id of ['maya', 'victor', 'clara', 'walter', 'samuel', 'sofia']) {
      expect(amountOf(visit(id), state())).toBe('');
      expect(coverageStatus(visit(id), state())).toBe(id === 'walter' ? 'waiting' : 'person');
    }
  });

  it('unlocks once every missing figure is typed in, and a typed 0 counts', () => {
    expect(coverageLock(visit('maya'), typed('0', '20', ''))).not.toBe('');
    expect(coverageLock(visit('maya'), typed('0', '120', '25'))).not.toBe('');
    expect(coverageLock(visit('maya'), typed('0', '20', '25'))).toBe('');
    expect(amountOf(visit('maya'), typed('0', '20', '25'))).toBe('$53');
    expect(coverageStatus(visit('maya'), typed('0', '20', '25'))).toBe('review');
  });

  it('cannot be unlocked by typing when the price itself is missing', () => {
    expect(coverageLock(visit('clara'), state())).toContain('price');
  });

  // Same answer as the backend's estimate_breakdown() for these two lines.
  it('adds services billed together, and uses the deductible and the copay once', () => {
    const theodore = visit('theodore');
    expect(sharesOf(theodore, theodore.benefits!)).toEqual([
      { deductible: 100, coinsurance: 10, copay: 30, owes: 140 },
      { deductible: 0, coinsurance: 16, copay: 0, owes: 16 },
    ]);
    expect(amountOf(theodore, state())).toBe('$156');
  });

  it('stops services billed together at the yearly maximum', () => {
    const benefits = { deductible: 0, coinsurance: 50, copay: 0, yearlyMax: 90 };
    expect(sharesOf(visit('theodore'), benefits).map(({ owes }) => owes)).toEqual([75, 15]);
  });

  it('says when the payers were last asked', () => {
    expect(lastCheck(state())).toContain('06:00 AM');
    expect(lastCheck(state({ checkedAt: '2026-01-05T15:30:00' }))).toContain('03:30 PM');
  });

  it('gives the front desk an amount only after approval', () => {
    const hannah = visit('hannah');
    expect(deskLineOf(hannah, state())).toBe('No amount yet. The estimate is not approved.');
    expect(deskLineOf(hannah, state({ decision: { hannah: 'sent' } }))).toContain('Expect $42 to $51 from the patient. Authorization not on file.');
  });

  it('charges no deductible for a preventive screening colonoscopy', () => {
    const hannah = visit('hannah');
    expect(hannah.screening).toBe(true);
    // $200 of the deductible is left, and none of it is charged: 10% coinsurance on $420 and on $510.
    expect(sharesOf(hannah, hannah.benefits!)).toEqual([
      { deductible: 0, coinsurance: 42, copay: 0, owes: 42 },
      { deductible: 0, coinsurance: 51, copay: 0, owes: 51 },
    ]);
    expect(amountOf(hannah, state())).toBe('$42 to $51');
    // The same colonoscopy when it is not a screening uses the deductible first.
    expect(sharesOf({ ...hannah, screening: false }, hannah.benefits!).map(({ owes }) => owes)).toEqual([222, 231]);
    // Daniel's colonoscopy is not a screening: his deductible is charged.
    expect(sharesOf(visit('daniel'), visit('daniel').benefits!)[0].deductible).toBe(350);
  });

  it('shows both outcomes of inactive insurance: reached and checked again, or a task for the front desk', () => {
    // Not reached: no estimate, and the front desk collect the card.
    const victor = visit('victor');
    expect(victor.cover).toBe('ended');
    expect(coverageStatus(victor, state())).toBe('person');
    expect(victor.stop?.done).toBe('Task created for the front desk');
    expect(deskLineOf(victor, state())).toBe('No amount yet. The insurance is inactive and the patient was not reached. Collect the insurance card and update the details.');
    // Reached: the new details were checked again, so the visit is active and priced. Good news is not a warning.
    const theodore = visit('theodore');
    expect(theodore.cover).toBe('active');
    expect(theodore.notes?.[0]).toMatchObject({ good: true });
    expect(openWarning(theodore)).toBe(false);
    expect(coverageStatus(theodore, state())).toBe('review');
  });

  it('keeps a list of estimates staff reported as wrong, for the biller', () => {
    expect(wrongLock('45')).toBe('');
    expect(wrongLock('45.5')).toBe('');
    expect(wrongLock('')).not.toBe('');
    expect(wrongLock('about 50')).not.toBe('');
    expect(wrongEstimates(state(), SAMPLE_COVERAGE)).toEqual([]);
    const reported = state({ decision: { hannah: 'sent' }, wrong: { hannah: { amount: '80', reason: 'A code was missing', at: '2026-01-05T10:00:00Z' } } });
    expect(wrongEstimates(reported, SAMPLE_COVERAGE)).toEqual([expect.objectContaining({ name: visit('hannah').name, right: '$80', reason: 'A code was missing', sent: amountOf(visit('hannah'), reported) })]);
  });

  it('marks an estimate the agent sent alone until a person has looked at it', () => {
    const alone = state({ decision: { hannah: 'sent' }, alone: { hannah: true } });
    expect(coverageStatus(visit('hannah'), alone)).toBe('alone');
    expect(unseenEstimates(alone, SAMPLE_COVERAGE)).toBe(1);
    // It went out, so the front desk has its amount either way.
    expect(deskLineOf(visit('hannah'), alone)).toBe(deskLineOf(visit('hannah'), state({ decision: { hannah: 'sent' } })));
    expect(coverageStatus(visit('hannah'), { ...alone, looked: { hannah: '2026-01-05T10:00:00Z' } })).toBe('sent');
    expect(coverageStatus(visit('hannah'), state({ decision: { hannah: 'sent' } }))).toBe('sent');
    // The review list in Settings > AI Agents: a row per estimate, with the step that allowed it and no patient name.
    expect(aloneRows(alone, SAMPLE_COVERAGE)).toEqual([expect.objectContaining({ id: 'hannah', step: 'Send the estimate to the patient', looked: false })]);
    expect(aloneRows(alone, SAMPLE_COVERAGE)[0].what).not.toContain('Hannah');
    expect(unseenEstimates(state(), SAMPLE_COVERAGE)).toBe(0);
  });

  it('marks a sent estimate as changed when the plan answers differently, and withdraws nothing', () => {
    const eleanor = visit('eleanor');
    const before = amountOf(eleanor, state());
    expect(coverageStatus(eleanor, state())).toBe('sent');
    const again = state({ checkedAt: '2026-01-05T12:00:00Z' });
    expect(coverageStatus(eleanor, again)).toBe('changed');
    expect(amountOf(eleanor, again)).not.toBe(before);
    expect(deskLineOf(eleanor, again)).toContain(`Expect ${before} from the patient, as sent.`);
    expect(coverageStatus(eleanor, { ...again, decision: { eleanor: 'sent' } })).toBe('sent');
    // A visit whose answer did not change stays where it was.
    expect(coverageStatus(visit('hannah'), again)).toBe(coverageStatus(visit('hannah'), state()));
  });

  it('never sends an estimate alone while a warning is open, and stops at the daily limit', () => {
    const alone = aloneEstimates(SAMPLE_COVERAGE, state(), 25);
    expect(alone.length).toBeGreaterThan(0);
    expect(alone.some(openWarning)).toBe(false);
    // The follow-up period and workers' compensation warnings are on these two.
    ['omar', 'grace'].forEach((id) => expect(alone.map((row) => row.id)).not.toContain(id));
    expect(aloneEstimates(SAMPLE_COVERAGE, state(), 1)).toEqual([alone[0]]);
  });
});
