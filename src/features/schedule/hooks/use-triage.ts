import { useMemo } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import dayjs from '../../../lib/dayjs';
import {
  useSchedulingAppointmentsTriageRetrieve,
  useSchedulingAppointmentsTriageUpdate,
} from '../../../sdk/scheduling-triage';
import {
  getPatientsVitalsListQueryKey,
  usePatientsVitalsCreate,
  usePatientsVitalsPartialUpdate,
  usePatientsVitalsRetrieve,
} from '../../../sdk/patients';
import {
  emptyTriageDraft,
  fromVitalRow,
  toVitalBody,
  type TriageDraft,
} from '../constants/triage';
import { invalidateScheduling } from '../data/scheduling-cache';

/**
 * One appointment's triage, as the drawer works with it.
 *
 * The pass is two rows, not one: the observations are a chart vitals row (the
 * same table the patient chart edits, which is where the pain score lives) and
 * the triage row points at it. Saving writes the vitals first so the triage
 * always names a row that exists.
 */
export function useTriage(appointmentUuid: string, patientUuid: string) {
  const queryClient = useQueryClient();

  const triage = useSchedulingAppointmentsTriageRetrieve(appointmentUuid, {
    query: { enabled: Boolean(appointmentUuid) },
  });
  const saved = triage.data?.data ?? null;
  // The uuid is all the triage carries; the readings come off the chart row.
  const vitals = usePatientsVitalsRetrieve(patientUuid, saved?.vitals ?? '', {
    query: { enabled: Boolean(saved?.vitals) },
  });

  const saveTriage = useSchedulingAppointmentsTriageUpdate();
  const createVitals = usePatientsVitalsCreate();
  const updateVitals = usePatientsVitalsPartialUpdate();

  // What the pass opens on. The drawer mounts its form only once this is
  // settled and keeps it in its own state from there, so a refetch never
  // overwrites what the nurse is typing.
  const initial: TriageDraft = useMemo(() => (saved ? {
    ...fromVitalRow(vitals.data?.data),
    medications: (saved.medications ?? []).map((row) => ({
      medication: row.medication ?? null, name: row.name ?? '', dose: row.dose ?? '', frequency: row.frequency ?? '',
    })),
    note: saved.note ?? '',
  } : emptyTriageDraft()), [saved, vitals.data]);

  const save = async (values: TriageDraft, complete: boolean) => {
    const body = toVitalBody(values);
    let vitalsUuid = saved?.vitals ?? null;
    if (body) {
      const response = vitalsUuid
        ? await updateVitals.mutateAsync({ uuid: patientUuid, vitalUuid: vitalsUuid, data: body })
        : await createVitals.mutateAsync({
          uuid: patientUuid,
          // The chart stores when a set was taken; the pass is taking it now.
          data: { recorded_on: dayjs().format('YYYY-MM-DD'), recorded_time: dayjs().format('HH:mm'), ...body },
        });
      vitalsUuid = response.data.uuid;
      void queryClient.invalidateQueries({ queryKey: getPatientsVitalsListQueryKey(patientUuid) });
    }
    await saveTriage.mutateAsync({
      uuid: appointmentUuid,
      data: {
        vitals: vitalsUuid,
        medications: values.medications.map(({ medication, name, dose, frequency }) => ({ medication, name, dose, frequency })),
        note: values.note,
        complete,
      },
    });
    // The visit moved (In triage / Ready for encounter): the list and calendar refetch.
    void invalidateScheduling(queryClient);
  };

  return {
    initial,
    /** The saved pass — null until one has been taken. */
    saved,
    isLoading: triage.isPending || (Boolean(saved?.vitals) && vitals.isPending),
    isSaving: saveTriage.isPending || createVitals.isPending || updateVitals.isPending,
    save,
  };
}
