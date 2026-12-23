import { useMemo, useState } from 'react';
import { keepPreviousData, useQueryClient } from '@tanstack/react-query';
import {
  getSettingsAvailabilityAppointmentTypesListQueryKey,
  useSettingsAvailabilityAppointmentTypesCreate,
  useSettingsAvailabilityAppointmentTypesDestroy,
  useSettingsAvailabilityAppointmentTypesList,
  useSettingsAvailabilityAppointmentTypesPartialUpdate,
} from '../../../../sdk/settings-appointment-types';
import { useSettingsAvailabilityProvidersList } from '../../../../sdk/settings-availability';
import type { AppointmentType as ApiAppointmentType } from '../../../../sdk/schemas';
import { palette } from '../../../../theme/palette';
import { describeApiError } from '../../../../lib/api-error';
import { useSnackbar } from '../../../../hooks/use-snackbar';
import { useDebouncedValue } from '../../../../hooks/use-debounced-value';
import type { AppointmentType } from '../../types';

/** Row 2 of the picker's grid: saturated enough to tell apart on a calendar. */
const NEW_TYPE_COLORS = palette.swatchGrid[1];

/** The unsaved "+ New" row lives under this id until its first save. */
export const DRAFT_ID = 'draft';

/** The shape the editor hands back on save — everything except the id. */
export type AppointmentTypeDraft = Omit<AppointmentType, 'id'>;

/** Provider rows as `{value: uuid, label: name}` select options. */
const toOptions = (rows: { uuid: string; name: string }[] = []) =>
  rows.map((provider) => ({ value: provider.uuid, label: provider.name }));

const fromApi = (
  row: ApiAppointmentType,
  providerName: (uuid: string) => string | undefined,
): AppointmentType => {
  const minutes = row.default_duration_minutes ?? 30;
  // Whole hours read as hours; everything else as minutes.
  const asHours = minutes >= 60 && minutes % 60 === 0;
  return {
    id: row.uuid,
    title: row.name,
    color: row.color_code || palette.categorical.violet,
    duration: asHours ? minutes / 60 : minutes,
    durationUnit: asHours ? 'hour' : 'minute',
    // A stored override whose provider has since been archived is dropped —
    // there is no name to show and nothing left for it to override.
    providerDurations: (row.provider_durations ?? []).flatMap((override) => {
      const name = providerName(override.provider);
      return name
        ? [{ providerId: override.provider, providerName: name, minutes: override.minutes }]
        : [];
    }),
    instructions: row.instructions ?? '',
    procedures: row.default_procedure_codes.map((c) => ({ key: c.uuid, value: `${c.code} — ${c.description}`, chip: c.code })),
  };
};

const toApiBody = (draft: AppointmentTypeDraft) => ({
  name: draft.title,
  color_code: draft.color,
  default_duration_minutes: draft.duration * (draft.durationUnit === 'hour' ? 60 : 1),
  provider_durations: draft.providerDurations.map((override) => ({
    provider: override.providerId,
    minutes: override.minutes,
  })),
  instructions: draft.instructions,
  default_procedures: draft.procedures.map((procedure) => procedure.key),
});

/**
 * Owns the appointment type list and which one is being edited, backed by the
 * appointment-type endpoints.
 *
 * "+ New" opens a client-side draft that is NOT in the list — nothing hits the
 * server, and nothing appears in the sidebar, until its first Save, which
 * creates the type and selects the real row.
 */
export function useAppointmentTypes(search: string) {
  const queryClient = useQueryClient();
  const [draft, setDraft] = useState<AppointmentType | null>(null);
  /*
   * The selection is held as an id, not as the record. Holding the record would
   * leave the editor showing a stale copy the moment a save rewrites the list —
   * looking it up on every render means the panes can never disagree.
   */
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const { showSuccess, showError, snackbar } = useSnackbar();

  const debouncedSearch = useDebouncedValue(search.trim(), 300);
  // ponytail: page_size 200 and no paging — search is the API's, paging is not.
  // Add a Paginator under the list the day a practice passes 200 types.
  const query = useSettingsAvailabilityAppointmentTypesList(
    { page_size: 200, ...(debouncedSearch ? { search: debouncedSearch } : {}) },
    { query: { placeholderData: keepPreviousData } },
  );
  // Every provider names the overrides already saved; only active ones are
  // offered for a new override (KAN-1733). Filtering the first list instead
  // would drop an inactive provider's override from the form — and the next
  // Save would delete it.
  const providersQuery = useSettingsAvailabilityProvidersList({ page_size: 200 });
  const activeProvidersQuery = useSettingsAvailabilityProvidersList({ page_size: 200, status: 'active' });

  const invalidate = () => {
    void queryClient.invalidateQueries({
      queryKey: getSettingsAvailabilityAppointmentTypesListQueryKey(),
    });
  };

  const create = useSettingsAvailabilityAppointmentTypesCreate();
  const patch = useSettingsAvailabilityAppointmentTypesPartialUpdate();
  const destroy = useSettingsAvailabilityAppointmentTypesDestroy({
    mutation: {
      onSuccess: () => {
        invalidate();
        showSuccess('Appointment type deleted.');
      },
      onError: (error) =>
        showError(describeApiError(error, 'The appointment type could not be deleted.')),
    },
  });

  /** Every provider — what saved overrides are named from. */
  const providerNames = useMemo(() => toOptions(providersQuery.data?.data.results), [providersQuery.data]);
  /** Active providers — what the override picker offers. */
  const providerOptions = useMemo(() => toOptions(activeProvidersQuery.data?.data.results), [activeProvidersQuery.data]);

  const serverTypes = useMemo(
    () =>
      (query.data?.data.results ?? []).map((row) =>
        fromApi(row, (uuid) => providerNames.find((option) => option.value === uuid)?.label),
      ),
    [query.data, providerNames],
  );

  // Nothing picked yet (first load): open the first row.
  const effectiveSelectedId = selectedId ?? serverTypes[0]?.id ?? null;

  /*
   * The draft is editable but unlisted: it lives here, not in `types`, so the
   * sidebar shows types the practice actually offers. A row reading "Untitled
   * appointment type" is claiming one exists before anything has been saved.
   */
  const selected = useMemo(
    () =>
      effectiveSelectedId === DRAFT_ID
        ? draft
        : serverTypes.find((type) => type.id === effectiveSelectedId) ?? null,
    [draft, serverTypes, effectiveSelectedId],
  );

  const handleSave = (values: AppointmentTypeDraft) => {
    setSaveError(null);
    const onError = (error: unknown) =>
      setSaveError(describeApiError(error, 'The appointment type could not be saved.'));

    if (effectiveSelectedId === DRAFT_ID) {
      create.mutate(
        { data: toApiBody(values) },
        {
          onSuccess: (response) => {
            setDraft(null);
            setSelectedId(response.data.uuid);
            invalidate();
            showSuccess('Appointment Type added successfully.');
          },
          onError,
        },
      );
      return;
    }

    if (!effectiveSelectedId) return;
    patch.mutate(
      { uuid: effectiveSelectedId, data: toApiBody(values) },
      {
        onSuccess: () => {
          invalidate();
          showSuccess('Appointment Type updated successfully.');
        },
        onError,
      },
    );
  };

  /**
   * Adds a blank draft and selects it, so New lands the user in the editor with
   * the cursor already on the thing they came to name.
   */
  const handleCreate = () => {
    setSaveError(null);
    setDraft({
      id: DRAFT_ID,
      title: '',
      // Cycled through the picker's mid-tone row rather than fixed, so
      // consecutive new types are not all the same colour and immediately
      // indistinguishable.
      color: NEW_TYPE_COLORS[serverTypes.length % NEW_TYPE_COLORS.length],
      duration: 30,
      durationUnit: 'minute',
      providerDurations: [],
      instructions: '',
      procedures: [],
    });
    setSelectedId(DRAFT_ID);
  };

  const handleDelete = (id: string) => {
    setSaveError(null);
    if (id === DRAFT_ID) {
      setDraft(null);
      setSelectedId(serverTypes[0]?.id ?? null);
      return;
    }
    destroy.mutate({ uuid: id });
    // Selection has to land somewhere, or the editor pane empties and the user
    // is left staring at a list with nothing open.
    if (id === effectiveSelectedId) {
      setSelectedId(serverTypes.find((type) => type.id !== id)?.id ?? null);
    }
  };

  const handleSelect = (id: string) => {
    setSaveError(null);
    // Leaving the draft for a real type throws it away: it is not in the list,
    // so nothing would lead back to it.
    if (id !== DRAFT_ID) setDraft(null);
    setSelectedId(id);
  };

  return {
    types: serverTypes,
    selected,
    selectedId: effectiveSelectedId,
    providerOptions,
    isLoading: query.isLoading,
    isSaving: create.isPending || patch.isPending,
    saveError,
    snackbar,
    setSelectedId: handleSelect,
    handleSave,
    handleCreate,
    handleDelete,
  };
}
