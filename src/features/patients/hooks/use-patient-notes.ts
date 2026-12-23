import {
  getPatientsAlertNotesListQueryKey,
  getPatientsNotesListQueryKey,
  usePatientsAlertNotesCreate,
  usePatientsAlertNotesDestroy,
  usePatientsAlertNotesList,
  usePatientsAlertNotesPartialUpdate,
  usePatientsLettersList,
  usePatientsNotesCreate,
  usePatientsNotesDestroy,
  usePatientsNotesList,
  usePatientsNotesPartialUpdate,
} from '../../../sdk/patients';
import type { PatientAlertNote, PatientNote } from '../../../sdk/schemas';
import { useInvalidatingMutation } from '../../../hooks/use-invalidating-mutation';
import { formatDate } from '../../../lib/formatters';
import { ALERT_PRIORITIES, BLANK, type AlertPriority } from '../constants/patient-chart-constants';
import type { AlertNoteRow, NoteRow } from '../types';
import type { PageParams } from './use-chart-page';

export function toNoteRow(api: PatientNote): NoteRow {
  return {
    uuid: api.uuid,
    text: api.text,
    author: api.created_by_name || BLANK,
    date: formatDate(api.created_at),
  };
}

export function toAlertNoteRow(api: PatientAlertNote): AlertNoteRow {
  return {
    ...toNoteRow(api),
    visibleAt: api.visible_at || BLANK,
    priority: (api.priority as AlertPriority) || 'Low',
    isActive: api.is_active ?? true,
    inactiveReason: api.inactive_reason ?? '',
  };
}

/** Without a page from the caller (the banner, the alert digest): the lot. */
const ALL = { page_size: 200 };

/** The alerts still on, in `ALERT_PRIORITIES` order; the sort is stable, so newest-first holds within a priority. */
export const activeByPriority = (rows: AlertNoteRow[]) =>
  rows.filter((row) => row.isActive).sort((a, b) => ALERT_PRIORITIES.indexOf(a.priority) - ALERT_PRIORITIES.indexOf(b.priority));

export function usePatientNotes(patientUuid: string, page: PageParams = ALL) {
  const query = usePatientsNotesList(patientUuid, page, { query: { enabled: !!patientUuid } });
  const listKey = getPatientsNotesListQueryKey(patientUuid);
  const createMutation = useInvalidatingMutation(usePatientsNotesCreate, listKey);
  const updateMutation = useInvalidatingMutation(usePatientsNotesPartialUpdate, listKey);
  const removeMutation = useInvalidatingMutation(usePatientsNotesDestroy, listKey);
  return {
    notes: (query.data?.data.results ?? []).map(toNoteRow),
    count: query.data?.data.count ?? 0,
    isLoading: query.isLoading,
    create: (text: string) => createMutation.mutateAsync({ uuid: patientUuid, data: { text } }),
    update: (noteUuid: string, text: string) =>
      updateMutation.mutateAsync({ uuid: patientUuid, noteUuid, data: { text } }),
    remove: (noteUuid: string) => removeMutation.mutateAsync({ uuid: patientUuid, noteUuid }),
    isSaving: createMutation.isPending || updateMutation.isPending || removeMutation.isPending,
  };
}

export interface AlertNoteBody {
  text: string;
  visible_at: string;
  priority: string;
  is_active?: boolean;
  inactive_reason?: string;
}

export function usePatientAlertNotes(patientUuid: string, page: PageParams = ALL) {
  const query = usePatientsAlertNotesList(patientUuid, page, { query: { enabled: !!patientUuid } });
  const listKey = getPatientsAlertNotesListQueryKey(patientUuid);
  const createMutation = useInvalidatingMutation(usePatientsAlertNotesCreate, listKey);
  const updateMutation = useInvalidatingMutation(usePatientsAlertNotesPartialUpdate, listKey);
  const removeMutation = useInvalidatingMutation(usePatientsAlertNotesDestroy, listKey);
  const alertNotes = (query.data?.data.results ?? []).map(toAlertNoteRow);
  return {
    alertNotes,
    count: query.data?.data.count ?? 0,
    activeAlerts: activeByPriority(alertNotes),
    isLoading: query.isLoading,
    create: (body: AlertNoteBody) => createMutation.mutateAsync({ uuid: patientUuid, data: body }),
    update: (noteUuid: string, body: Partial<AlertNoteBody>) =>
      updateMutation.mutateAsync({ uuid: patientUuid, noteUuid, data: body }),
    setActive: (noteUuid: string, isActive: boolean, reason = '') =>
      updateMutation.mutateAsync({
        uuid: patientUuid, noteUuid, data: { is_active: isActive, inactive_reason: isActive ? '' : reason },
      }),
    remove: (noteUuid: string) => removeMutation.mutateAsync({ uuid: patientUuid, noteUuid }),
    isSaving: createMutation.isPending || updateMutation.isPending || removeMutation.isPending,
  };
}

/**
 * The notes and letters recorded on this patient's encounters (Post-procedure >
 * Note), read-only here — a letter is written and kept on its encounter (KAN-2027).
 * Fetched only while its tab is open: without a page, nothing is asked for.
 */
export function usePatientLetters(patientUuid: string, page?: PageParams) {
  const query = usePatientsLettersList(patientUuid, page, { query: { enabled: !!patientUuid && !!page } });
  return {
    letters: query.data?.data.results ?? [],
    count: query.data?.data.count ?? 0,
    isLoading: query.isLoading,
  };
}
