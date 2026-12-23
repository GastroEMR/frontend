/**
 * Why a whole day has nothing bookable on it.
 *
 * A blocked day comes back as a full grid of slots that are all unavailable,
 * not as an empty list, so the picker's "no availability" empty state never
 * fired: the user saw fourteen struck-through chips under a heading still
 * offering to select an available time, with no way to tell a deliberately
 * blocked day from a screen that had failed to load (AGC-4765). The reason is
 * already on every slot — this turns it into one sentence for the screen.
 *
 * Kept as a pure function so each reason, and the mixed-reason fallback, is
 * testable without rendering the modal.
 */

/** The part of a computed slot this module needs. */
export interface SlotAvailability {
  is_available: boolean;
  unavailable_reason: string | null;
}

interface DayContext {
  /** The provider's own name; falls back to the neighbouring wording. */
  providerName?: string;
  /** The date as already shown on screen, e.g. "9 Sep 2026". */
  dateLabel: string;
}

/**
 * A sentence explaining why nothing on this day can be taken, or null when the
 * day has something bookable (or no slots at all — the caller's existing empty
 * state already covers that, and its wording is unchanged).
 */
export function unavailableDayMessage(
  slots: readonly SlotAvailability[],
  { providerName, dateLabel }: DayContext,
): string | null {
  if (slots.length === 0) return null;
  if (slots.some((slot) => slot.is_available)) return null;

  const reasons = new Set(slots.map((slot) => slot.unavailable_reason));
  // Only speak to a cause the whole day agrees on. A day part-blocked and
  // part-booked has no single true sentence, so it gets the neutral one rather
  // than a reason picked arbitrarily from the first chip.
  if (reasons.size === 1) {
    const [reason] = [...reasons];
    if (reason === 'blocked') {
      return `${providerName || 'This user'} is not available on ${dateLabel}.`;
    }
    if (reason === 'closure') return `The clinic is closed on ${dateLabel}.`;
    if (reason === 'booked') return `Every slot on ${dateLabel} is booked.`;
  }
  return `No times are available on ${dateLabel}.`;
}
