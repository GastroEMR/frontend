import { describe, expect, it } from 'vitest';
import { NINA, PATIENTS } from '../../../dummy-data/data/people';
import { COVERAGE_DAY, SAMPLE_COVERAGE } from '../../schedule/data/coverage-run-data';
import { SAMPLE_CHECK_INS } from '../../schedule/data/self-check-in-data';
import { LATE_FEE, LOOK_AHEAD_DAYS, REVIEW_AFTER_HOURS, REVIEW_FROM_HOUR, REVIEW_TO_HOUR, SAMPLE_TEXT_THREADS, SLOTS_OFFERED, reviewText, type RescheduleThread, type ReviewRequest } from '../data/text-agent-data';
import { aiCalled, aloneRows, EMPTY_TEXT_STATE, isLate, moveSteps, reviewDue, textStatus, threadsAlone } from './use-text-agent';
import dayjs from '../../../lib/dayjs';

const thread = (id: string) => SAMPLE_TEXT_THREADS.find((row) => row.id === id)!;
const at = '2026-01-05T10:00:00Z';

describe('rescheduling agent design', () => {
  it('waits for a pick, then for staff, and moves only on approval', () => {
    expect(textStatus(thread('lena'), EMPTY_TEXT_STATE)).toBe('waiting');
    expect(textStatus(thread('omar'), EMPTY_TEXT_STATE)).toBe('approve');
    expect(textStatus(thread('omar'), { ...EMPTY_TEXT_STATE, moved: { omar: at } })).toBe('moved');
    expect(textStatus(thread('omar'), { ...EMPTY_TEXT_STATE, byPhone: { omar: at } })).toBe('call');
    expect(textStatus(thread('ivan'), EMPTY_TEXT_STATE)).toBe('moved');
    expect(textStatus(thread('lena'), { ...EMPTY_TEXT_STATE, byPhone: { lena: at } })).toBe('call');
    expect(textStatus(thread('omar'), { ...EMPTY_TEXT_STATE, byPhone: { omar: at }, moved: { omar: at } })).toBe('moved');
    expect(textStatus(thread('omar'), { ...EMPTY_TEXT_STATE, byPhone: { omar: at }, closed: { omar: at } })).toBe('closed');
    expect(textStatus(thread('aisha'), { ...EMPTY_TEXT_STATE, closed: { aisha: at } })).toBe('closed');
  });

  it('texts the offered times earliest first, inside the look-ahead, with the pick among them', () => {
    SAMPLE_TEXT_THREADS.forEach((row) => {
      if (row.kind !== 'reschedule' || !row.offered) return;
      expect(row.offered).toEqual([...row.offered].sort());
      expect(row.offered).toHaveLength(SLOTS_OFFERED);
      row.offered.forEach((iso) => expect(dayjs(iso).diff(dayjs(), 'day')).toBeLessThan(LOOK_AHEAD_DAYS));
      if (row.picked !== undefined) expect(row.picked).toBeLessThan(row.offered.length);
    });
  });

  it('offers no times for a procedure or a reply about symptoms, whatever staff clicked', () => {
    (['walter', 'aisha'] as const).forEach((id) => {
      expect((thread(id) as RescheduleThread).offered).toBeUndefined();
      expect(textStatus(thread(id), { ...EMPTY_TEXT_STATE, moved: { [id]: at } })).toBe('person');
    });
    expect(thread('aisha').messages.at(-1)?.text).toContain('911');
  });

  it('calls the patient when no time is picked by text, and opens a front desk task only when none is picked on the call', () => {
    expect(aiCalled(thread('lena'))).toBe(false);
    // Picked on the AI call: it goes to approval like a pick by text, with no call task.
    expect(aiCalled(thread('isaac'))).toBe(true);
    expect(textStatus(thread('isaac'), EMPTY_TEXT_STATE)).toBe('approve');
    expect(moveSteps(thread('isaac') as RescheduleThread).join()).toContain('Patient asked on the AI call');
    // Nothing picked on the AI call either: only then the front desk call.
    expect(aiCalled(thread('lucille'))).toBe(true);
    expect(textStatus(thread('lucille'), EMPTY_TEXT_STATE)).toBe('call');
    expect(textStatus(thread('lucille'), { ...EMPTY_TEXT_STATE, closed: { lucille: at } })).toBe('closed');
  });

  it('adds the late cancellation fee only to a change less than 24 hours before the visit', () => {
    SAMPLE_TEXT_THREADS.forEach((row) => {
      if (row.kind !== 'reschedule') return;
      expect(Boolean(row.fee)).toBe(isLate(row));
      // The patient is told the fee with the times.
      if (row.fee) expect(row.messages.map(({ text }) => text).join()).toContain(`$${LATE_FEE} late cancellation fee`);
    });
    // Card on file: charged before the visit is moved. No card: paid by the link first, so approving charges nothing.
    const steps = moveSteps(thread('nadia') as RescheduleThread);
    expect(steps.findIndex((step) => step.includes('late cancellation fee'))).toBeLessThan(steps.findIndex((step) => step.startsWith('Books')));
    expect((thread('edward') as RescheduleThread).fee).toEqual({ paid: 'link' });
    expect(moveSteps(thread('edward') as RescheduleThread).join()).not.toContain('Charges');
    expect(moveSteps(thread('omar') as RescheduleThread).join()).not.toContain('fee');
  });

  it('books the new time before it cancels the old one', () => {
    const steps = moveSteps(thread('omar') as RescheduleThread);
    expect(steps.findIndex((step) => step.startsWith('Books'))).toBeLessThan(steps.findIndex((step) => step.startsWith('Cancels')));
  });
});

describe('rescheduling agent acting alone', () => {
  const ids = (state = EMPTY_TEXT_STATE, room = 25, now = dayjs()) => threadsAlone(SAMPLE_TEXT_THREADS, state, room, now).map(({ id }) => id);

  it('moves only an office visit with a time picked, and never within two hours of it', () => {
    expect(ids()).toEqual(['omar', 'nina', 'isaac', 'nadia', 'edward']);
    expect(ids(EMPTY_TEXT_STATE, 1)).toEqual(['omar']);
    const { visitAt } = thread('omar') as RescheduleThread;
    expect(ids(EMPTY_TEXT_STATE, 25, dayjs(visitAt).subtract(90, 'minute'))).not.toContain('omar');
  });

  it('is marked until someone looks, and a move staff took back is not made again', () => {
    const done = { ...EMPTY_TEXT_STATE, moved: { omar: at }, alone: { omar: at } };
    expect(textStatus(thread('omar'), done)).toBe('alone');
    expect(textStatus(thread('omar'), { ...done, looked: { omar: at } })).toBe('moved');
    const undone = { ...done, moved: {}, byPhone: { omar: at } };
    expect(textStatus(thread('omar'), undone)).toBe('call');
    expect(ids({ ...undone, byPhone: {} })).toEqual(['nina', 'isaac', 'nadia', 'edward']);
    expect(aloneRows(undone, SAMPLE_TEXT_THREADS)).toMatchObject([{ id: 'omar', looked: true }]);
  });

  it('never says by text that staff confirm it: the agent may do that alone', () => {
    SAMPLE_TEXT_THREADS.forEach(({ messages }) => messages.forEach(({ text }) => expect(text).not.toMatch(/staff confirm/)));
  });
});

it('moves Nina to the visit the coverage run and check-in show for her', () => {
  const nina = thread('nina') as RescheduleThread;
  const visit = SAMPLE_COVERAGE.find(({ mrn }) => mrn === nina.mrn)!;
  expect(dayjs(nina.offered![nina.picked!]).format('YYYY-MM-DD HH:mm')).toBe(`${COVERAGE_DAY.format('YYYY-MM-DD')} ${visit.time}`);
  expect(SAMPLE_CHECK_INS.find(({ mrn }) => mrn === nina.mrn)?.time).toBe(visit.time);
});

it('uses the number and chart of a sample patient on every thread', () => {
  SAMPLE_TEXT_THREADS.forEach((row) => {
    const chart = [...PATIENTS, NINA].find(({ name }) => name === row.patient);
    if (chart) expect({ mrn: row.mrn, phone: row.phone }).toEqual({ mrn: chart.mrn, phone: chart.phone });
    if (chart && row.kind === 'review' && row.email) expect(row.email).toBe(chart.email);
  });
  // Waits on the fax screen as a new referral, so no past visit to ask about.
  expect(SAMPLE_TEXT_THREADS.map(({ patient }) => patient)).not.toContain('Nora Whitfield');
});

describe('review request design', () => {
  it('goes out two hours after checkout', () => {
    const clara = thread('review-clara') as ReviewRequest;
    expect(textStatus(clara, EMPTY_TEXT_STATE)).toBe('scheduled');
    expect(dayjs(reviewDue(clara)).diff(clara.checkedOut, 'hour')).toBeGreaterThanOrEqual(REVIEW_AFTER_HOURS);
    expect(textStatus(thread('review-theodore'), EMPTY_TEXT_STATE)).toBe('sent');
  });

  it('keeps to the sending hours: an evening checkout is asked the next morning', () => {
    const due = (checkedOut: string) => dayjs(reviewDue({ ...(thread('review-clara') as ReviewRequest), checkedOut })).format('MM-DD HH:mm');
    expect(due(dayjs('2026-01-05T18:30:00').toISOString())).toBe('01-06 09:00');
    expect(due(dayjs('2026-01-05T06:00:00').toISOString())).toBe('01-05 09:00');
    expect(due(dayjs('2026-01-05T10:00:00').toISOString())).toBe('01-05 12:00');
    SAMPLE_TEXT_THREADS.forEach((row) => {
      if (row.kind !== 'review' || !row.messages.length) return;
      const hour = dayjs(row.messages[0].at).hour();
      expect(hour >= REVIEW_FROM_HOUR && hour < REVIEW_TO_HOUR).toBe(true);
    });
  });

  it('sends every patient the same words, with nothing about the visit', () => {
    expect(reviewText('Ann').replace('Ann', '')).toBe(reviewText('Bo').replace('Bo', ''));
    expect(reviewText('Ann')).toContain('Reply STOP');
    expect(reviewText('Ann', 'Email')).not.toContain('STOP');
  });

  it('holds a second request back, and leaves a reply to a person', () => {
    expect(textStatus(thread('review-victor'), EMPTY_TEXT_STATE)).toBe('held');
    expect((thread('review-victor') as ReviewRequest).held).toContain('Contact limit');
    // Removed at check-out by the front desk, and a visit with a complication recorded.
    expect(thread('review-yuki')).toMatchObject({ held: expect.stringContaining('Removed at check-out'), messages: [] });
    expect(textStatus(thread('review-yuki'), EMPTY_TEXT_STATE)).toBe('held');
    expect(thread('review-sofia')).toMatchObject({ held: expect.stringContaining('Complication recorded for the visit'), messages: [] });
    expect(thread('review-grace').why).toContain('practice manager');
    expect(textStatus(thread('review-philip'), EMPTY_TEXT_STATE)).toBe('failed');
    // The practice switch stops what is scheduled, and changes nothing already sent.
    expect(textStatus(thread('review-clara'), { ...EMPTY_TEXT_STATE, reviewsOff: true })).toBe('held');
    expect(textStatus(thread('review-theodore'), { ...EMPTY_TEXT_STATE, reviewsOff: true })).toBe('sent');
    expect(textStatus(thread('review-henry'), { ...EMPTY_TEXT_STATE, closed: { 'review-henry': at } })).toBe('held');
    expect(textStatus(thread('review-grace'), EMPTY_TEXT_STATE)).toBe('reply');
    expect(textStatus(thread('review-grace'), { ...EMPTY_TEXT_STATE, closed: { 'review-grace': at } })).toBe('closed');
  });
});
