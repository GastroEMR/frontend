import { usePatientsMedicationsActiveList, usePatientsMedicationsList } from '../../../sdk/patients';
import type { ClinicalMedication, PatientMedication, PatientsMedicationsListParams } from '../../../sdk/schemas';
import type { MedicationTab } from '../constants/patient-chart-constants';
import type { MedicationRow } from '../types';
import type { PageParams } from './use-chart-page';

export const toMedicationRow = (api: PatientMedication): MedicationRow => ({
  uuid: api.uuid,
  name: api.name,
  dose: api.dose,
  route: api.route,
  category: api.category,
  isReversal: api.is_reversal,
  givenOn: api.given_on,
  givenAt: api.given_at,
  givenBy: api.given_by,
  procedure: api.procedure,
  location: api.location,
  encounterStatus: api.encounter_status,
  isChartEntry: false,
  frequency: '',
  note: '',
});

export const MED_SOURCE: Record<ClinicalMedication['source'], string> = { triage: 'Current', infusion: 'Infusion', procedure: 'Procedure', chart: 'Chart' };

/** An active medication (`medications/active/`, the Clinical card's list) in the tab's row shape. */
export const toActiveMedicationRow = (api: ClinicalMedication): MedicationRow => ({
  uuid: api.key,
  name: api.name,
  dose: api.dose,
  route: api.route,
  category: MED_SOURCE[api.source],
  isReversal: false,
  givenOn: api.visit_date,
  givenAt: api.time,
  givenBy: api.recorded_by,
  procedure: [api.phase, api.frequency, api.visit_type].filter(Boolean).join(' · '),
  location: '',
  encounterStatus: '',
  isChartEntry: api.source === 'chart',
  frequency: api.frequency,
  note: api.notes,
});

/** During Procedure is the procedures still under way (`active`); a closed or Completed visit's doses are Past (KAN-1878). */
export const medicationParams = (tab: MedicationTab, search: string, page: PageParams): PatientsMedicationsListParams => ({
  ...page,
  scope: tab === 'past' ? 'past' : 'active',
  ...(search ? { search } : {}),
});

/**
 * One page of the tab, newest first. Read-only. Active reads the Clinical card's
 * list (current triage meds + open procedures/infusions) so the two always match;
 * Past and During Procedure read the doses given in the patient's procedures.
 */
export function usePatientMedications(patientUuid: string, tab: MedicationTab, search: string, page: PageParams) {
  const isActive = tab === 'active';
  const active = usePatientsMedicationsActiveList(patientUuid, { ...page, ...(search ? { search } : {}) }, {
    query: { enabled: !!patientUuid && isActive },
  });
  const given = usePatientsMedicationsList(patientUuid, medicationParams(tab, search, page), {
    query: { enabled: !!patientUuid && !isActive },
  });
  const query = isActive ? active : given;
  return {
    rows: isActive ? (active.data?.data.results ?? []).map(toActiveMedicationRow) : (given.data?.data.results ?? []).map(toMedicationRow),
    count: query.data?.data.count ?? 0,
    isLoading: query.isLoading,
  };
}
