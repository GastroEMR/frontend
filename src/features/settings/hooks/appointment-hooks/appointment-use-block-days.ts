import { useMemo, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import dayjs from '../../../../lib/dayjs';
import { detectTimezone } from '../../../../lib/timezones';
import {
  getSettingsAvailabilityProvidersBlockDaysListQueryKey,
  getSettingsAvailabilityProvidersListQueryKey,
  useSettingsAvailabilityBlockDaysDestroy,
  useSettingsAvailabilityBlockDaysPartialUpdate,
  useSettingsAvailabilityProvidersBlockDaysCreate,
  useSettingsAvailabilityProvidersBlockDaysList,
} from '../../../../sdk/settings-availability';
import type { BlockDay as ApiBlockDay } from '../../../../sdk/schemas';
import { useSnackbar } from '../../../../hooks/use-snackbar';
import { describeApiError, fieldErrorsFrom } from '../../../../lib/api-error';
import type { BlockDay } from '../../types';

/** The values the add/edit form hands back — everything except the id and read-only name. */
export type BlockDayDraft = Omit<BlockDay, 'id' | 'locationName'>;

/** One month's worth of blocks, under the heading it is listed beneath. */
export interface BlockDayGroup {
  /** `YYYY-MM`, for a stable key and for ordering. */
  key: string;
  /** "September 2025". */
  label: string;
  blocks: BlockDay[];
}

const fromApiBlockDay = (row: ApiBlockDay): BlockDay => ({
  id: row.uuid,
  title: row.title,
  startDate: row.start_date,
  endDate: row.end_date,
  startTime: row.start_time ?? '00:00',
  endTime: row.end_time ?? '20:00',
  locationId: row.location ?? '',
  locationName: row.location_name,
  appointmentTypeIds: row.appointment_types ?? [],
  daysOfWeek: row.days_of_week ?? [],
});

const toApiBody = (draft: BlockDayDraft) => ({
  title: draft.title,
  start_date: draft.startDate,
  end_date: draft.endDate,
  start_time: draft.startTime,
  end_time: draft.endTime,
  location: draft.locationId || null,
  appointment_types: draft.appointmentTypeIds,
  days_of_week: draft.daysOfWeek,
});

/**
 * Groups blocks by the month they start in, oldest first.
 *
 * Grouped because a block list is read chronologically — "what is coming up in
 * December" — and a flat table of dates makes that a scan rather than a glance.
 * Grouped by *start* date: a block spanning a month boundary belongs to the
 * month it begins in, which is where someone looking for it would expect it.
 */
export function groupBlockDaysByMonth(blocks: BlockDay[]): BlockDayGroup[] {
  const ordered = [...blocks].sort((a, b) => {
    const diff = dayjs(a.startDate).valueOf() - dayjs(b.startDate).valueOf();
    // Two blocks on the same day fall back to their titles, so the order is
    // stable rather than depending on the order they were entered.
    return diff !== 0 ? diff : a.title.localeCompare(b.title, undefined, { sensitivity: 'base' });
  });

  const groups: BlockDayGroup[] = [];

  ordered.forEach((block) => {
    const key = dayjs(block.startDate).format('YYYY-MM');
    const last = groups[groups.length - 1];

    if (last?.key === key) last.blocks.push(block);
    else groups.push({ key, label: dayjs(block.startDate).format('MMMM YYYY'), blocks: [block] });
  });

  return groups;
}

/**
 * Owns a provider's blocked time, backed by the block-day endpoints.
 *
 * The grouping stays client-side — the list is one provider's leave, not a
 * dataset worth paging.
 */
export function useAppointmentBlockDays(providerId: string) {
  /** The block being edited, or `null` while the form is adding a new one. */
  const [editingId, setEditingId] = useState<string | null>(null);
  const queryClient = useQueryClient();

  // ponytail: page_size 200 and no paging — a provider's block list is dozens
  // of rows at most. Page server-side the day one is not.
  const query = useSettingsAvailabilityProvidersBlockDaysList(providerId, { page_size: 200 });

  const invalidate = () => {
    void queryClient.invalidateQueries({
      queryKey: getSettingsAvailabilityProvidersBlockDaysListQueryKey(providerId),
    });
    // The availability list's Block Days count is stale now too.
    void queryClient.invalidateQueries({
      queryKey: getSettingsAvailabilityProvidersListQueryKey(),
    });
  };
  const { showSuccess, showError, snackbar } = useSnackbar();
  const mutation = (done: string, failed: string) => ({
    mutation: {
      onSuccess: () => {
        invalidate();
        showSuccess(done);
      },
      onError: (error: unknown) => showError(describeApiError(error, failed)),
    },
  });

  const create = useSettingsAvailabilityProvidersBlockDaysCreate(
    mutation('Block day added.', 'The block day could not be added.'),
  );
  const patch = useSettingsAvailabilityBlockDaysPartialUpdate(
    mutation('Block day updated.', 'The block day could not be updated.'),
  );
  const destroy = useSettingsAvailabilityBlockDaysDestroy(
    mutation('Block day deleted.', 'The block day could not be deleted.'),
  );

  const blocks = useMemo(
    () => (query.data?.data.results ?? []).map(fromApiBlockDay),
    [query.data],
  );

  const groups = useMemo(() => groupBlockDaysByMonth(blocks), [blocks]);

  const editing = useMemo(
    () => blocks.find((block) => block.id === editingId) ?? null,
    [blocks, editingId],
  );

  /**
   * Resolves to the server's per-field errors (`{ end_time: '…' }`), empty on
   * success — so the form can keep what was typed and mark the field instead
   * of wiping the row.
   */
  const handleSubmit = async (draft: BlockDayDraft): Promise<Record<string, string>> => {
    try {
      // Saved, new or edited, on the app's clock (`APP_TIMEZONE`: Central unless `.env` says otherwise).
      const data = { ...toApiBody(draft), timezone: detectTimezone() };
      if (editingId) {
        await patch.mutateAsync({ uuid: editingId, data });
        setEditingId(null);
      } else {
        await create.mutateAsync({ uuid: providerId, data });
      }
      return {};
    } catch (error) {
      return fieldErrorsFrom(error);
    }
  };

  const handleDelete = (id: string) => {
    destroy.mutate({ uuid: id });
    // The form has to drop out of edit mode too, or Save would write to a block
    // that is no longer there.
    if (id === editingId) setEditingId(null);
  };

  return {
    blocks,
    groups,
    editing,
    editingId,
    isLoading: query.isLoading,
    snackbar,
    setEditingId,
    handleSubmit,
    isSaving: create.isPending || patch.isPending,
    handleDelete,
  };
}
