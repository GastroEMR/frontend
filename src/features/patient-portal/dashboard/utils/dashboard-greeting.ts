/**
 * The line under "Welcome back, <name>".
 *
 * Counted from the same fixtures the cards read, so it cannot claim work that
 * is not on the screen — "3 forms" over a portal showing two is the bug this
 * shape prevents, and it is the reason the sentence is derived rather than
 * written. When nothing is outstanding it falls back to the practice's own
 * welcome copy rather than to a cheerful line invented here.
 *
 * Split out of the page as plain functions because this is the one piece of
 * the dashboard with a rule worth testing — see `dashboard-greeting.test.ts` beside it.
 */

/**
 * The practice's own line, shown when a patient owes nothing at all.
 *
 * A fallback rather than a cheerful sentence invented here: "You're all caught
 * up!" is the portal talking about itself, and this screen is meant to be
 * about the record.
 */
export const WELCOME_FALLBACK =
  'Everything is up to date. Your records and statements are here whenever you need them.';

export const plural = (count: number, noun: string) => (count === 1 ? noun : `${noun}s`);

export interface GreetingCounts {
  appointments: number;
  forms: number;
  unread: number;
}

/**
 * "You have 2 upcoming appointments, 1 form to complete and 2 unread
 * notifications." — with the Oxford-less comma list the design uses, and the
 * last item joined by "and".
 */
export function greetingSummary(
  counts: GreetingCounts,
  fallback: string = WELCOME_FALLBACK,
): string {
  const parts = [
    counts.appointments &&
      `${counts.appointments} upcoming ${plural(counts.appointments, 'appointment')}`,
    counts.forms && `${counts.forms} ${plural(counts.forms, 'form')} to complete`,
    counts.unread && `${counts.unread} unread ${plural(counts.unread, 'notification')}`,
  ].filter((part): part is string => Boolean(part));

  if (!parts.length) return fallback;

  const last = parts.pop() as string;
  return `You have ${parts.length ? `${parts.join(', ')} and ` : ''}${last}.`;
}
