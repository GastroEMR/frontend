import type { Dayjs } from '../../../lib/dayjs';

/** The queue's From / To date filter; either end may be open. */
export interface DateRange {
  from: Dayjs | null;
  to: Dayjs | null;
}

export const NO_RANGE: DateRange = { from: null, to: null };

/** Both ends set and From after To: the range matches nothing, so it is said and not applied. */
export const isReversed = (range: DateRange) => !!(range.from && range.to && range.from.isAfter(range.to, 'day'));

/** `{ received_from: '2026-09-01' }` for the ends that are set; nothing for a reversed range. */
export function rangeParams(range: DateRange, prefix: string): Record<string, string> {
  if (isReversed(range)) return {};
  return {
    ...(range.from ? { [`${prefix}_from`]: range.from.format('YYYY-MM-DD') } : {}),
    ...(range.to ? { [`${prefix}_to`]: range.to.format('YYYY-MM-DD') } : {}),
  };
}

/** A queue's request: the search box plus the quick view's server filter. */
export function listParams<P extends object>(search: string, views: readonly { id: string; params: P }[], view: string): P {
  return { ...(search.trim() ? { search: search.trim() } : {}), ...views.find((v) => v.id === view)?.params } as P;
}

// Moved to `src/hooks` so shared components can page too; re-exported for the queues.
export { usePagedList } from '../../../hooks/use-paged-list';
