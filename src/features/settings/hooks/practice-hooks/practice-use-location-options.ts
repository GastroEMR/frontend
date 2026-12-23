import { useSettingsPracticeLocationsList } from '../../../../sdk/settings-practice-locations';
import { fromApiLocation } from './practice-use-locations';
import type { PracticeLocation } from '../../types';

/**
 * One page big enough to be the whole list.
 *
 * A practice runs tens of locations, not thousands, so this is every one of
 * them — and a picker that only offered the first twenty would silently hide
 * the site somebody works at.
 */
const ALL_LOCATIONS_PAGE_SIZE = 200;

/**
 * The active locations, as options for a picker, plus a lookup by id.
 *
 * Shared because three screens need the same list and each had its own copy
 * built from the mock array at module load — which is exactly why they could
 * not move to the API one at a time.
 *
 * Only active ones are offered: an inactive location is somewhere the practice
 * has stopped working, so assigning somebody to it is never the intent. A
 * record already pointing at one keeps it — `byId` holds every location, so a
 * historic assignment still renders with its name rather than a bare uuid.
 */
export function useActiveLocationOptions() {
  const query = useSettingsPracticeLocationsList({ page_size: ALL_LOCATIONS_PAGE_SIZE });

  const locations = (query.data?.data.results ?? []).map(fromApiLocation);
  const active = locations.filter((location) => location.status === 'active');

  return {
    /** For `CustomMultiSelect`, which takes `{ key, value }`. */
    options: active.map((location) => ({ key: location.id, value: location.name })),
    /** For `CustomSelect`, which takes `{ value, label }` — the slot rows' location picker. */
    items: active.map((location) => ({ value: location.id, label: location.name })),
    /** Every location by id, active or not — for reading an id back as a name. */
    byId: new Map<string, PracticeLocation>(
      locations.map((location) => [location.id, location]),
    ),
    isLoading: query.isLoading,
  };
}
