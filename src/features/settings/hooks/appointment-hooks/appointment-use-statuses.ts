import dayjs from '../../../../lib/dayjs';
import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import {
  getSettingsAvailabilityAppointmentStatusesListQueryKey,
  useSettingsAvailabilityAppointmentStatusesCreate,
  useSettingsAvailabilityAppointmentStatusesDestroy,
  useSettingsAvailabilityAppointmentStatusesList,
  useSettingsAvailabilityAppointmentStatusesPartialUpdate,
} from '../../../../sdk/settings-appointment-statuses';
import type { AppointmentStatus as ApiAppointmentStatus } from '../../../../sdk/schemas';
import { describeApiError } from '../../../../lib/api-error';
import { useSnackbar } from '../../../../hooks/use-snackbar';
import type { AppointmentStatus, AppointmentStatusDraft, AppointmentStatusSortKey } from '../../types';
import { useMasterServerTable } from '../master-hooks/master-use-table';

const fromApi = (row: ApiAppointmentStatus): AppointmentStatus => ({
  id: row.uuid,
  name: row.name,
  backgroundColor: row.background_color,
  textColor: row.text_color,
  systemCode: row.system_code ?? '',
  createdDate: row.created_at,
  // Both stamps are written on create, a moment apart: a row nobody has edited
  // shows no Updated Date (KAN-1733).
  updatedDate: dayjs(row.updated_at).diff(row.created_at, 'second') >= 1 ? row.updated_at : '',
});

const toApiBody = (draft: AppointmentStatusDraft) => ({
  name: draft.name,
  background_color: draft.backgroundColor,
  text_color: draft.textColor,
  // No system_code: the form doesn't edit it, and '' would wipe the seeded codes.
});

/**
 * The appointment status list, searched, sorted and paged by
 * `/api/settings/availability/appointment-statuses/`.
 */
export function useAppointmentStatuses(options: { query: string }) {
  const queryClient = useQueryClient();
  const [saveError, setSaveError] = useState<string | null>(null);
  const { showSuccess, showError, snackbar } = useSnackbar();

  const invalidate = () => {
    void queryClient.invalidateQueries({
      queryKey: getSettingsAvailabilityAppointmentStatusesListQueryKey(),
    });
  };

  const create = useSettingsAvailabilityAppointmentStatusesCreate();
  const patch = useSettingsAvailabilityAppointmentStatusesPartialUpdate();
  const destroy = useSettingsAvailabilityAppointmentStatusesDestroy({
    mutation: {
      onSuccess: () => {
        invalidate();
        showSuccess('Appointment status deleted.');
      },
      onError: (error) =>
        showError(describeApiError(error, 'The appointment status could not be deleted.')),
    },
  });

  const table = useMasterServerTable<ApiAppointmentStatus, AppointmentStatus, AppointmentStatusSortKey>({
    search: options.query,
    orderingFor: { name: 'name', createdDate: 'created_at', updatedDate: 'updated_at' },
    fromApi,
    useList: useSettingsAvailabilityAppointmentStatusesList,
  });

  /** Creates or updates, depending on whether an id is given. */
  const handleSubmit = (draft: AppointmentStatusDraft, id: string | null) => {
    setSaveError(null);
    const onError = (error: unknown) =>
      setSaveError(describeApiError(error, 'The appointment status could not be saved.'));

    if (id) {
      patch.mutate(
        { uuid: id, data: toApiBody(draft) },
        {
          onSuccess: () => {
            invalidate();
            showSuccess('Appointment Status updated successfully.');
          },
          onError,
        },
      );
      return;
    }
    create.mutate(
      { data: toApiBody(draft) },
      {
        onSuccess: () => {
          invalidate();
          showSuccess('Appointment Status added successfully.');
          // Newest first on the server, so the new row lands on page one.
          table.handlePageChange(null, 0);
        },
        onError,
      },
    );
  };

  const handleDelete = (id: string) => {
    setSaveError(null);
    destroy.mutate({ uuid: id });
  };

  return {
    ...table,
    saveError,
    snackbar,
    handleSubmit,
    handleDelete,
    isSaving: create.isPending || patch.isPending,
  };
}
