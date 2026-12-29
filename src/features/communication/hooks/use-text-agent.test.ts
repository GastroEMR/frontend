import { describe, expect, it } from 'vitest';
import { LOOK_AHEAD_DAYS, REVIEW_AFTER_HOURS, REVIEW_FROM_HOUR, REVIEW_TO_HOUR, SAMPLE_TEXT_THREADS, SLOTS_OFFERED, reviewText, type RescheduleThread, type ReviewRequest } from '../data/text-agent-data';
import { EMPTY_TEXT_STATE, moveSteps, reviewDue, textStatus } from './use-text-agent';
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

  it('books the new time before it cancels the old one', () => {
    const steps = moveSteps(thread('omar') as RescheduleThread);
    expect(steps.findIndex((step) => step.startsWith('Books'))).toBeLessThan(steps.findIndex((step) => step.startsWith('Cancels')));
  });
});

describe('review request design', () => {
  it('goes out two hours after checkout', () => {
    const nora = thread('review-nora') as ReviewRequest;
    expect(textStatus(nora, EMPTY_TEXT_STATE)).toBe('scheduled');
    expect(dayjs(reviewDue(nora)).diff(nora.checkedOut, 'hour')).toBeGreaterThanOrEqual(REVIEW_AFTER_HOURS);
    expect(textStatus(thread('review-theodore'), EMPTY_TEXT_STATE)).toBe('sent');
  });

  it('keeps to the sending hours: an evening checkout is asked the next morning', () => {
    const due = (checkedOut: string) => dayjs(reviewDue({ ...(thread('review-nora') as ReviewRequest), checkedOut })).format('MM-DD HH:mm');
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
    expect(textStatus(thread('review-philip'), EMPTY_TEXT_STATE)).toBe('failed');
    // The practice switch stops what is scheduled, and changes nothing already sent.
    expect(textStatus(thread('review-nora'), { ...EMPTY_TEXT_STATE, reviewsOff: true })).toBe('held');
    expect(textStatus(thread('review-theodore'), { ...EMPTY_TEXT_STATE, reviewsOff: true })).toBe('sent');
    expect(textStatus(thread('review-henry'), { ...EMPTY_TEXT_STATE, closed: { 'review-henry': at } })).toBe('held');
    expect(textStatus(thread('review-grace'), EMPTY_TEXT_STATE)).toBe('reply');
    expect(textStatus(thread('review-grace'), { ...EMPTY_TEXT_STATE, closed: { 'review-grace': at } })).toBe('closed');
  });
});
