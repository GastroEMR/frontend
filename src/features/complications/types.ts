import type { Complication as ApiComplication, ComplicationTypeEnum } from '../../sdk/schemas';

/** The API row is the feature's row — nothing here reads a field under a different name. */
export type Complication = ApiComplication;

export type ComplicationSortKey = 'occurred_on' | 'created_at';

export interface ComplicationFilters {
  /** ISO dates, inclusive; blank for open-ended. */
  from: string;
  to: string;
  types: ComplicationTypeEnum[];
  /** Provider uuids — matches only rows mirrored from an encounter. */
  physicians: string[];
}
