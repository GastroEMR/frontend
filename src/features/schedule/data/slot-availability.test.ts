import { describe, it, expect } from 'vitest';
import { unavailableDayMessage, type SlotAvailability } from './slot-availability';

const CONTEXT = { providerName: 'porter front', dateLabel: '9 Sep 2026' };

const free = (): SlotAvailability => ({ is_available: true, unavailable_reason: null });
const taken = (reason: string): SlotAvailability => ({
  is_available: false,
  unavailable_reason: reason,
});

describe('unavailableDayMessage', () => {
  it('names the provider when the whole day is blocked', () => {
    const slots = Array.from({ length: 14 }, () => taken('blocked'));
    expect(unavailableDayMessage(slots, CONTEXT)).toBe(
      'porter front is not available on 9 Sep 2026.',
    );
  });

  it('falls back to the neighbouring wording when the name is unknown', () => {
    expect(unavailableDayMessage([taken('blocked')], { dateLabel: '9 Sep 2026' })).toBe(
      'This user is not available on 9 Sep 2026.',
    );
  });

  it('says the clinic is closed for a closure', () => {
    expect(unavailableDayMessage([taken('closure'), taken('closure')], CONTEXT)).toBe(
      'The clinic is closed on 9 Sep 2026.',
    );
  });

  it('says the day is fully booked when every slot is taken', () => {
    expect(unavailableDayMessage([taken('booked'), taken('booked')], CONTEXT)).toBe(
      'Every slot on 9 Sep 2026 is booked.',
    );
  });

  it('stays neutral when the reasons disagree', () => {
    // Part-blocked, part-booked: no single reason is true of the day.
    expect(unavailableDayMessage([taken('blocked'), taken('booked')], CONTEXT)).toBe(
      'No times are available on 9 Sep 2026.',
    );
  });

  it('stays neutral for an unrecognised reason', () => {
    expect(unavailableDayMessage([taken('something-new')], CONTEXT)).toBe(
      'No times are available on 9 Sep 2026.',
    );
  });

  it('says nothing when a single slot is still bookable', () => {
    const slots = [...Array.from({ length: 13 }, () => taken('blocked')), free()];
    expect(unavailableDayMessage(slots, CONTEXT)).toBeNull();
  });

  it('says nothing when the day has no slots at all', () => {
    // The picker's existing "no availability" empty state owns this case and is
    // deliberately left unchanged.
    expect(unavailableDayMessage([], CONTEXT)).toBeNull();
  });
});
