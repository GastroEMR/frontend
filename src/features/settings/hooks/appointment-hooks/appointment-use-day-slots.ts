import { useEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import dayjs from '../../../../lib/dayjs';
import {
  getSettingsAvailabilityProvidersListQueryKey,
  getSettingsAvailabilityProvidersSlotsRetrieveQueryKey,
  useSettingsAvailabilityProvidersSlotsRetrieve,
  useSettingsAvailabilityProvidersSlotsUpdate,
} from '../../../../sdk/settings-availability';
import type { ProviderSlots, SlotOverride, SlotRange } from '../../../../sdk/schemas';
import { useSnackbar } from '../../../../hooks/use-snackbar';
import { describeApiError } from '../../../../lib/api-error';
import { detectTimezone } from '../../../../lib/timezones';
import { WEEKDAYS } from '../../constants/appointment-constants/availability-constants';
import type {
  AvailabilityDateOverride,
  AvailabilityDateRange,
  AvailabilitySlot,
  DayAvailability,
  Weekday,
} from '../../types';
import { overlappingSlotIndexes } from '../../types';
import { DATE_FORMAT } from '../../../../lib/formatters';

/** The fields of a slot a row can change. */
export type SlotPatch = Partial<
  Pick<AvailabilitySlot, 'startTime' | 'endTime' | 'locationId' | 'appointmentTypeIds'>
>;

/** Local ids only have to be unique within one render tree, not across sessions. */
let counter = 0;
const nextId = (prefix: string) => `${prefix}-${(counter += 1)}`;

const emptySlot = (): AvailabilitySlot => ({
  id: nextId('slot'),
  startTime: '',
  endTime: '',
  locationId: '',
  appointmentTypeIds: [],
});

/** A blank week for a newly added date range — nothing assumed about it. */
export const emptyWeek = (): DayAvailability[] =>
  WEEKDAYS.map((weekday) => ({
    day: weekday.id,
    enabled: false,
    slots: [emptySlot()],
  }));

/** One API range -> the screen's shape: all seven days, absent ones disabled. */
const fromApiRange = (range: SlotRange): AvailabilityDateRange => ({
  id: nextId('range'),
  startDate: range.effective_from,
  savedStartDate: range.effective_from,
  endDate: range.effective_to ?? '',
  savedEndDate: range.effective_to ?? '',
  days: WEEKDAYS.map((weekday) => {
    const day = range.days.find((entry) => entry.day_of_week === weekday.id);
    if (!day) {
      return { day: weekday.id, enabled: false, slots: [emptySlot()] };
    }
    return {
      day: weekday.id,
      enabled: true,
      slots: day.blocks.map((block) => ({
        id: nextId('slot'),
        startTime: block.start_time,
        endTime: block.end_time,
        locationId: block.location ?? '',
        appointmentTypeIds: block.appointment_types,
      })),
    };
  }),
});

const fromApiOverride = (override: SlotOverride): AvailabilityDateOverride => ({
  id: nextId('override'),
  date: override.date,
  savedDate: override.date,
  slots: override.blocks.map((block) => ({
    id: nextId('slot'),
    startTime: block.start_time,
    endTime: block.end_time,
    locationId: block.location ?? '',
    appointmentTypeIds: block.appointment_types,
  })),
});

interface Schedule {
  ranges: AvailabilityDateRange[];
  overrides: AvailabilityDateOverride[];
}

/**
 * The server's rota -> the screen's shape. Used to seed and to discard edits.
 * Entries wholly in the past are dropped: nothing can be booked on them, and
 * old ones saved before Appointment Type was required would block every save.
 * The PUT replaces the rota, so the next save soft-deletes them.
 */
export const fromApi = (data: ProviderSlots): Schedule => {
  const today = dayjs().format('YYYY-MM-DD');
  return {
    ranges: data.ranges
      .filter((range) => !range.effective_to || range.effective_to >= today)
      .map(fromApiRange),
    overrides: (data.overrides ?? [])
      .filter((override) => override.date >= today)
      .map(fromApiOverride),
  };
};

const toApiBlocks = (slots: AvailabilitySlot[]) =>
  slots
    .filter((slot) => slot.startTime && slot.endTime)
    .map((slot) => ({
      start_time: slot.startTime,
      end_time: slot.endTime,
      location: slot.locationId,
      appointment_types: slot.appointmentTypeIds,
    }));

/**
 * The screen's state -> the PUT body. The payload is the whole truth: disabled
 * days and half-typed slots (a missing time) are simply not sent — they are
 * drafts, not availability.
 */
export const toApiBody = (
  ranges: AvailabilityDateRange[],
  overrides: AvailabilityDateOverride[],
  timezone: string,
): ProviderSlots =>
  ({
    // The zone these clock times were entered in.
    timezone,
    ranges: ranges
      .filter((range) => range.startDate)
      .map((range) => ({
        effective_from: range.startDate,
        effective_to: range.endDate || null,
        days: range.days
          .filter((day) => day.enabled)
          .map((day) => ({ day_of_week: day.day, blocks: toApiBlocks(day.slots) }))
          .filter((day) => day.blocks.length > 0),
      })),
    overrides: overrides
      .filter((override) => override.date)
      .map((override) => ({ date: override.date, blocks: toApiBlocks(override.slots) }))
      .filter((override) => override.blocks.length > 0),
  }) as ProviderSlots;

/** `[from, to]` with an open end treated as forever. */
const spanOf = (range: { startDate: string; endDate: string }) => ({
  from: range.startDate,
  to: range.endDate || '9999-12-31',
});

/**
 * Which other range each range clashes with, by id.
 *
 * Weekly ranges may not overlap — each date belongs to one pattern. Both sides
 * of a clash are reported so both cards can show it.
 */
export function rangeConflicts(ranges: AvailabilityDateRange[]): Map<string, string> {
  const conflicts = new Map<string, string>();
  ranges.forEach((a) => {
    if (!a.startDate) return;
    ranges.forEach((b) => {
      if (a.id === b.id || !b.startDate) return;
      const one = spanOf(a);
      const other = spanOf(b);
      if (one.from <= other.to && other.from <= one.to) {
        const label = b.endDate
          ? `${dayjs(b.startDate).format(DATE_FORMAT)} – ${dayjs(b.endDate).format(DATE_FORMAT)}`
          : `${dayjs(b.startDate).format(DATE_FORMAT)} (no end date)`;
        conflicts.set(
          a.id,
          `These dates overlap the range ${label}. Each date can belong to only one weekly pattern — adjust one of them.`,
        );
      }
    });
  });
  return conflicts;
}

// Every block names where it is: a booking takes its slot's location, and one with none cannot be booked.
const isIncomplete = (slot: AvailabilitySlot) =>
  !slot.startTime || !slot.endTime || !slot.locationId || slot.appointmentTypeIds.length === 0;

/** A new or re-dated start before today. A saved past start is left alone. */
export const startsInPast = (range: AvailabilityDateRange) =>
  Boolean(range.startDate) &&
  range.startDate !== range.savedStartDate &&
  range.startDate < dayjs().format('YYYY-MM-DD');

/** A new or re-dated end before today. A saved end that has passed is left alone. */
export const endsInPast = (range: AvailabilityDateRange) =>
  Boolean(range.endDate) &&
  range.endDate !== range.savedEndDate &&
  range.endDate < dayjs().format('YYYY-MM-DD');

/** A new or re-dated date-specific entry before today. A saved one that has passed is left alone. */
export const overrideInPast = (override: AvailabilityDateOverride) =>
  Boolean(override.date) &&
  override.date !== override.savedDate &&
  override.date < dayjs().format('YYYY-MM-DD');

/** True while anything on screen would be rejected by the server. */
export function hasBlockingErrors(
  ranges: AvailabilityDateRange[],
  overrides: AvailabilityDateOverride[],
  conflicts: Map<string, string>,
): boolean {
  if (
    conflicts.size > 0 ||
    ranges.some((range) => startsInPast(range) || endsInPast(range)) ||
    overrides.some(overrideInPast)
  ) {
    return true;
  }

  const missing =
    ranges.some(
      (range) =>
        !range.startDate ||
        !range.endDate ||
        range.days.some((day) => day.enabled && day.slots.some(isIncomplete)),
    ) || overrides.some((override) => !override.date || override.slots.some(isIncomplete));
  if (missing) return true;

  const backwards = ranges.some(
    (range) => range.startDate && range.endDate && range.endDate < range.startDate,
  );
  if (backwards) return true;

  const slotOverlap = ranges.some((range) =>
    range.days.some((day) => day.enabled && overlappingSlotIndexes(day.slots).size > 0),
  );
  if (slotOverlap) return true;

  const overrideOverlap = overrides.some(
    (override) => overlappingSlotIndexes(override.slots).size > 0,
  );
  if (overrideOverlap) return true;

  const dates = overrides.map((override) => override.date).filter(Boolean);
  return new Set(dates).size !== dates.length;
}

/**
 * Owns a provider's weekly patterns and date-specific hours, backed by the
 * slots endpoint.
 *
 * The local state is the source of truth while editing — changes are held
 * locally and nothing reaches the server until Save, which pushes the whole rota
 * as one bulk replace. Save refuses while a client-detected error is on screen:
 * the inline errors are the messenger, the server 400 (a toast) only the backstop.
 *
 * Every updater is written as a nested map rather than a mutation so the ranges
 * array, the range, the day and the slot are all replaced. Editing in place
 * would leave React comparing an object against itself and skipping the render.
 */
export function useAppointmentDaySlots(providerId: string) {
  /* One state object, deliberately: ranges and overrides always travel to the
   * server together (the PUT is a bulk replace of both), so holding them in two
   * states let a save read a stale half — which is how a range edit once wiped
   * every override. One object cannot desynchronise. */
  const [schedule, setSchedule] = useState<Schedule>({ ranges: [], overrides: [] });
  const { ranges, overrides } = schedule;
  /** The card just added, so the tab can open it expanded. */
  const [lastAddedRangeId, setLastAddedRangeId] = useState<string | null>(null);
  const queryClient = useQueryClient();
  const { showSuccess, showError, snackbar } = useSnackbar();

  const query = useSettingsAvailabilityProvidersSlotsRetrieve(providerId);
  const update = useSettingsAvailabilityProvidersSlotsUpdate();

  // Seeded from the server once per provider; after that the screen leads.
  const seeded = useRef(false);
  useEffect(() => {
    if (seeded.current || !query.data) return;
    seeded.current = true;
    setSchedule(fromApi(query.data.data));
  }, [query.data]);

  const conflicts = rangeConflicts(ranges);

  const [isDirty, setIsDirty] = useState(false);
  /* Required-field errors only appear after a Save is attempted: a freshly
   * added blank row is a draft, not a mistake, until you try to keep it. */
  const [showErrors, setShowErrors] = useState(false);

  const handleSave = () => {
    if (hasBlockingErrors(ranges, overrides, conflicts)) {
      setShowErrors(true);
      showError('Fix the highlighted fields before saving.');
      return;
    }
    update.mutate(
      // The times on screen are the app's clock (`APP_TIMEZONE`: Central unless `.env` says otherwise), so every save files them in it.
      { uuid: providerId, data: toApiBody(ranges, overrides, detectTimezone()) },
      {
        onSuccess: () => {
          // The list's counts and the cached GET are both stale now. The GET
          // is refetched (not just marked) because Discard reverts to it.
          void queryClient.invalidateQueries({
            queryKey: getSettingsAvailabilityProvidersListQueryKey(),
          });
          void queryClient.invalidateQueries({
            queryKey: getSettingsAvailabilityProvidersSlotsRetrieveQueryKey(providerId),
          });
          setSchedule((current) => ({
            ...current,
            ranges: current.ranges.map((range) => ({
              ...range,
              savedStartDate: range.startDate,
              savedEndDate: range.endDate,
            })),
            overrides: current.overrides.map((override) => ({ ...override, savedDate: override.date })),
          }));
          setIsDirty(false);
          setShowErrors(false);
          showSuccess('Availability saved.');
        },
        onError: (error) => {
          showError(describeApiError(error, 'Availability could not be saved.'));
        },
      },
    );
  };

  const handleDiscard = () => {
    if (query.data) setSchedule(fromApi(query.data.data));
    setIsDirty(false);
    setShowErrors(false);
  };

  const mutate = (change: (current: Schedule) => Schedule) => {
    setIsDirty(true);
    setSchedule(change);
  };

  const apply = (change: (current: AvailabilityDateRange[]) => AvailabilityDateRange[]) => {
    mutate((current) => ({ ...current, ranges: change(current.ranges) }));
  };

  const applyOverrides = (
    change: (current: AvailabilityDateOverride[]) => AvailabilityDateOverride[],
  ) => {
    mutate((current) => ({ ...current, overrides: change(current.overrides) }));
  };

  /** Applies `change` to one range, leaving the others untouched. */
  const patchRange = (
    rangeId: string,
    change: (range: AvailabilityDateRange) => AvailabilityDateRange,
  ) => {
    apply((current) => current.map((range) => (range.id === rangeId ? change(range) : range)));
  };

  /** Applies `change` to one day inside one range. */
  const patchDay = (
    rangeId: string,
    day: Weekday,
    change: (slots: AvailabilitySlot[]) => AvailabilitySlot[],
  ) => {
    patchRange(rangeId, (range) => ({
      ...range,
      days: range.days.map((entry) =>
        entry.day === day ? { ...entry, slots: change(entry.slots) } : entry,
      ),
    }));
  };

  const handleAddRange = () => {
    const id = nextId('range');
    setLastAddedRangeId(id);
    apply((current) => {
      // From today — or the day after the last range ends, so the new one does
      // not open already overlapping it — with no end date: open-ended until
      // told otherwise. A pre-filled end equal to the start silently made a
      // one-day range.
      const today = dayjs().format('YYYY-MM-DD');
      const lastEnd = current.map((range) => range.endDate).filter(Boolean).sort().at(-1);
      const startDate = lastEnd && lastEnd >= today ? dayjs(lastEnd).add(1, 'day').format('YYYY-MM-DD') : today;
      return [...current, { id, startDate, endDate: '', days: emptyWeek() }];
    });
  };

  const handleDeleteRange = (rangeId: string) => {
    apply((current) => current.filter((range) => range.id !== rangeId));
  };

  const handleRangeDatesChange = (rangeId: string, startDate: string, endDate: string) => {
    patchRange(rangeId, (range) => ({ ...range, startDate, endDate }));
  };

  const handleToggleDay = (rangeId: string, day: Weekday, enabled: boolean) => {
    patchRange(rangeId, (range) => ({
      ...range,
      days: range.days.map((entry) => (entry.day === day ? { ...entry, enabled } : entry)),
    }));
    // The slots are deliberately kept: switching a day off and changing your
    // mind should not cost you the times you already entered.
  };

  const handleAddSlot = (rangeId: string, day: Weekday) => {
    patchDay(rangeId, day, (slots) => [...slots, emptySlot()]);
  };

  const handleDeleteSlot = (rangeId: string, day: Weekday, slotId: string) => {
    patchDay(rangeId, day, (slots) => {
      const remaining = slots.filter((slot) => slot.id !== slotId);
      // Never empty: a day with no rows would collapse to nothing and leave no
      // control to add one back. Clearing the last slot empties it instead.
      return remaining.length > 0
        ? remaining
        : [{ ...slots[0], startTime: '', endTime: '', locationId: '', appointmentTypeIds: [] }];
    });
  };

  const handleSlotChange = (rangeId: string, day: Weekday, slotId: string, patch: SlotPatch) => {
    patchDay(rangeId, day, (slots) =>
      slots.map((slot) => (slot.id === slotId ? { ...slot, ...patch } : slot)),
    );
  };

  /**
   * Copies one day's slots onto every *other* enabled day in the same range.
   *
   * A week is usually the same shape five times over, and typing that five times
   * is where mistakes come from. Only enabled days are written to: a day that is
   * switched off has not been set up, and silently filling it in would look like
   * the copy had turned it on.
   */
  const handleCopyDay = (rangeId: string, day: Weekday) => {
    patchRange(rangeId, (range) => {
      const source = range.days.find((entry) => entry.day === day);
      if (!source) return range;

      return {
        ...range,
        days: range.days.map((entry) =>
          entry.day === day || !entry.enabled
            ? entry
            : {
                ...entry,
                // Fresh ids: two days sharing a slot id would make React treat
                // them as the same row and one delete would take out both.
                slots: source.slots.map((slot) => ({ ...slot, id: nextId('slot') })),
              },
        ),
      };
    });
  };

  /* --- date-specific hours (Calendly's overrides) ------------------------- */

  const handleAddOverride = () => {
    applyOverrides((current) => [
      ...current,
      { id: nextId('override'), date: '', slots: [emptySlot()] },
    ]);
  };

  const handleDeleteOverride = (overrideId: string) => {
    applyOverrides((current) => current.filter((override) => override.id !== overrideId));
  };

  const patchOverride = (
    overrideId: string,
    change: (override: AvailabilityDateOverride) => AvailabilityDateOverride,
  ) => {
    applyOverrides((current) =>
      current.map((override) => (override.id === overrideId ? change(override) : override)),
    );
  };

  const handleOverrideDateChange = (overrideId: string, date: string) => {
    patchOverride(overrideId, (override) => ({ ...override, date }));
  };

  const handleAddOverrideSlot = (overrideId: string) => {
    patchOverride(overrideId, (override) => ({
      ...override,
      slots: [...override.slots, emptySlot()],
    }));
  };

  const handleDeleteOverrideSlot = (overrideId: string, slotId: string) => {
    patchOverride(overrideId, (override) => {
      const remaining = override.slots.filter((slot) => slot.id !== slotId);
      return {
        ...override,
        slots: remaining.length > 0 ? remaining : [emptySlot()],
      };
    });
  };

  const handleOverrideSlotChange = (overrideId: string, slotId: string, patch: SlotPatch) => {
    patchOverride(overrideId, (override) => ({
      ...override,
      slots: override.slots.map((slot) => (slot.id === slotId ? { ...slot, ...patch } : slot)),
    }));
  };

  return {
    ranges,
    overrides,
    conflicts,
    showErrors,
    lastAddedRangeId,
    providerName: query.data?.data.provider_name ?? '',
    isLoading: query.isLoading,
    isDirty,
    isSaving: update.isPending,
    snackbar,
    handleSave,
    handleDiscard,
    handleAddRange,
    handleDeleteRange,
    handleRangeDatesChange,
    handleToggleDay,
    handleAddSlot,
    handleDeleteSlot,
    handleSlotChange,
    handleCopyDay,
    handleAddOverride,
    handleDeleteOverride,
    handleOverrideDateChange,
    handleAddOverrideSlot,
    handleDeleteOverrideSlot,
    handleOverrideSlotChange,
  };
}
