import { useState } from 'react';
import { keepPreviousData } from '@tanstack/react-query';
import {
  patientPortalHealthRecordsAllergiesList,
  patientPortalHealthRecordsMedicationsActiveList,
  patientPortalHealthRecordsMedicationsList,
  usePatientPortalHealthRecordsAllergiesList,
  usePatientPortalHealthRecordsMedicationsActiveList,
  usePatientPortalHealthRecordsMedicationsList,
} from '../../../../sdk/patient-portal-health-records';
import type { ClinicalMedication, PatientAllergy, PatientMedication } from '../../../../sdk/schemas';
import { useActivePatientUuid } from '../../hooks/use-portal-charts';

export type HealthRecordsTab = 'medications' | 'allergies';
/**
 * `active` — what the patient is on now, the chart's Active list (current triage list, unsigned
 * infusion and open procedure doses, KAN-2519); `past` — finished procedures' doses.
 */
export type MedicationScope = 'active' | 'past';

// ponytail: the API's max page size; a chart past 200 rows downloads its newest 200 — page through if that ever happens.
const DOWNLOAD_PAGE_SIZE = 200;

/**
 * The Health Records screen's data: one page of the open tab, newest first,
 * plus every row of either list for the download. Read-only — the practice
 * records allergies and doses, the patient reads them.
 *
 * No identifier in any call — the record comes from the session, or from the
 * `X-Patient-Uuid` header `client.ts` attaches for a guarantor.
 */
export function usePortalHealthRecords(tab: HealthRecordsTab, scope: MedicationScope) {
  const activeUuid = useActivePatientUuid();
  const [rowsPerPage, setRowsPerPage] = useState(10);
  // Snaps back to the first page when the record, tab, scope or page size
  // changes (pattern: `documents/hooks/use-portal-documents.ts`).
  const signature = `${activeUuid ?? ''}|${tab}|${scope}|${rowsPerPage}`;
  const [anchor, setAnchor] = useState({ signature, index: 0 });
  const page = anchor.signature === signature ? anchor.index : 0;

  const params = { page: page + 1, page_size: rowsPerPage };
  const options = { placeholderData: keepPreviousData };
  const allergies = usePatientPortalHealthRecordsAllergiesList(params, { query: { ...options, enabled: tab === 'allergies' } });
  const current = usePatientPortalHealthRecordsMedicationsActiveList(params, {
    query: { ...options, enabled: tab === 'medications' && scope === 'active' },
  });
  const past = usePatientPortalHealthRecordsMedicationsList(
    { ...params, scope: 'past' },
    { query: { ...options, enabled: tab === 'medications' && scope === 'past' } },
  );
  const query = tab === 'allergies' ? allergies : scope === 'active' ? current : past;

  return {
    allergies: allergies.data?.data.results ?? [],
    currentMedications: current.data?.data.results ?? [],
    pastMedications: past.data?.data.results ?? [],
    count: query.data?.data.count ?? 0,
    isLoading: query.isLoading,
    isError: query.isError,
    page,
    rowsPerPage,
    goToPage: (index: number) => setAnchor({ signature, index }),
    setRowsPerPage,
  };
}

export const fetchAllAllergies = (): Promise<PatientAllergy[]> =>
  patientPortalHealthRecordsAllergiesList({ page_size: DOWNLOAD_PAGE_SIZE }).then((response) => response.data.results);

export const fetchAllCurrentMedications = (): Promise<ClinicalMedication[]> =>
  patientPortalHealthRecordsMedicationsActiveList({ page_size: DOWNLOAD_PAGE_SIZE }).then((response) => response.data.results);

export const fetchAllPastMedications = (): Promise<PatientMedication[]> =>
  patientPortalHealthRecordsMedicationsList({ page_size: DOWNLOAD_PAGE_SIZE, scope: 'past' }).then(
    (response) => response.data.results,
  );
