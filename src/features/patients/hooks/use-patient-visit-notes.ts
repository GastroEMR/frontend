import { keepPreviousData } from '@tanstack/react-query';
import { useSchedulingVisitNotesList } from '../../../sdk/scheduling-triage';
import { useEncountersProcedureList } from '../../../sdk/encounters';
import type { PageParams } from './use-chart-page';

/** One page of a patient's visit notes, signed and unsigned alike, newest first. */
export function usePatientVisitNotes(patientUuid: string, page: PageParams) {
  const query = useSchedulingVisitNotesList(
    { patient: patientUuid, ...page },
    { query: { enabled: !!patientUuid, placeholderData: keepPreviousData } },
  );
  return {
    rows: query.data?.data.results ?? [],
    count: query.data?.data.count ?? 0,
    isLoading: query.isLoading,
  };
}

/** One page of a patient's procedure encounters (procedure day: checklist → report → close), newest first. */
export function usePatientProcedureEncounters(patientUuid: string, page: PageParams) {
  const query = useEncountersProcedureList(
    { patient: patientUuid, ...page },
    { query: { enabled: !!patientUuid, placeholderData: keepPreviousData } },
  );
  return {
    rows: query.data?.data.results ?? [],
    count: query.data?.data.count ?? 0,
    isLoading: query.isLoading,
  };
}
