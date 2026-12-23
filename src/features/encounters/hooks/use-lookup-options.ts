import { useMemo } from 'react';
import { isForbidden } from '../../../api/error-message';
import { formatDate, formatTime } from '../../../lib/formatters';
import { useInventoryMedicationsList } from '../../../sdk/inventory';
import { usePatientsVitalsList } from '../../../sdk/patients';
import { useSettingsMasterCliniciansList } from '../../../sdk/settings-master-clinicians';
import { useSettingsMasterCodesList } from '../../../sdk/settings-master-codes';
import { useSettingsPracticeUsersList } from '../../../sdk/settings-practice-users';
import type { Clinician, PatientVital } from '../../../sdk/schemas';
import { measure } from '../../patients/hooks/use-patient-vitals';
import type { LookupKind } from '../constants/visit-note-templates';

/** A lookup row's option: `value` is the label the note stores, one per line. */
export interface LookupOption {
  key: string;
  value: string;
  /** Codes: what a pick reads as in the typeahead (the bare code). */
  chip?: string;
  favorite?: boolean;
  /** CPT codes: the master's modifiers ("26,LT"), which a picked charge line starts with. */
  modifier?: string;
  /** Clinicians: the fax number on file (a note's Way of media starts with it). */
  fax?: string;
}

export type LookupOptionsKind = LookupKind | 'medications';

// Settings-sized lists: fetched once at the page cap and shared by every field of the kind.
// ponytail: `page_size: 200` is `MasterDataPagination.max_page_size`; a practice with more
// than 200 active users / clinicians / medications is truncated — page or search then.
const LIST_PAGE_SIZE = 200;
const STALE_TIME = 5 * 60 * 1000;
const listQuery = (enabled: boolean) => ({ query: { enabled, staleTime: STALE_TIME } });

/** `Title First Last, Suffix (Clinic)` — one line the note can print back. */
const clinicianLabel = (row: Clinician) =>
  `${[row.title, row.first_name, row.last_name].filter(Boolean).join(' ')}${row.suffix ? `, ${row.suffix}` : ''}${row.clinic_name ? ` (${row.clinic_name})` : ''}`;

/** The vitals row as one line, worded like the chart's vitals table. */
export const vitalLabel = (row: PatientVital) => [
  `${formatDate(row.recorded_on)}${row.recorded_time ? ` ${formatTime(row.recorded_time)}` : ''}`,
  `BP ${row.blood_pressure || '—'}`,
  `Pulse ${measure(row.pulse)}`,
  `Temp ${measure(row.temperature)}`,
  `RR ${measure(row.respiratory_rate)}`,
  `Ht ${measure(row.height_in, 'in')}`,
  `Wt ${measure(row.weight_lb, 'lb')}`,
  `BMI ${measure(row.bmi)}`,
  `Pain ${measure(row.pain_score)}`,
].join(' · ');

/**
 * The option list behind one lookup kind of the visit note — the practice
 * directory, the clinicians master, the codes master (searched server-side as
 * you type), this patient's vitals rows, or the medication inventory.
 *
 * Only the query for `kind` runs; `undefined` runs none. A 403 is reported as
 * `denied` so the field can fall back to typing — a refused lookup never blocks
 * the note (see `frontend/CLAUDE.md` § Roles).
 */
export function useLookupOptions(
  kind: LookupOptionsKind | undefined,
  { patientUuid = '', search = '', userType }: { patientUuid?: string; search?: string; userType?: 'provider' | 'user' } = {},
) {
  const isCodes = kind === 'icd' || kind === 'cpt';
  const isPeople = kind === 'people' || kind === 'providers';
  const people = useSettingsPracticeUsersList(
    { status: 'active', type: kind === 'providers' ? 'provider' : userType, page_size: LIST_PAGE_SIZE, ordering: 'last_name' },
    listQuery(isPeople),
  );
  const clinicians = useSettingsMasterCliniciansList({ status: 1, page_size: LIST_PAGE_SIZE }, listQuery(kind === 'clinicians'));
  const codes = useSettingsMasterCodesList(
    { code_type: kind === 'cpt' ? 'CPT' : 'ICD', status: 1, search: search || undefined, page_size: 20 },
    { query: { enabled: isCodes } },
  );
  const vitals = usePatientsVitalsList(patientUuid, { page_size: 20 }, listQuery(kind === 'vitals' && Boolean(patientUuid)));
  const medications = useInventoryMedicationsList(
    { status: 1, page_size: LIST_PAGE_SIZE, ordering: 'name' }, listQuery(kind === 'medications'),
  );

  const options = useMemo<LookupOption[]>(() => {
    switch (kind) {
      case 'people':
      case 'providers': return (people.data?.data.results ?? []).map((row) => ({ key: row.uuid, value: row.full_name }));
      case 'clinicians': return (clinicians.data?.data.results ?? []).map((row) => ({ key: row.uuid, value: clinicianLabel(row), fax: row.fax }));
      case 'icd':
      case 'cpt':
        return (codes.data?.data.results ?? []).map((row) => ({
          key: row.uuid, value: `${row.code} - ${row.description}`, chip: row.code, favorite: row.is_favorite, modifier: row.modifier,
        }));
      case 'vitals': return (vitals.data?.data.results ?? []).map((row) => ({ key: row.uuid, value: vitalLabel(row) }));
      case 'medications': return (medications.data?.data.results ?? []).map((row) => ({ key: row.uuid, value: row.name }));
      default: return [];
    }
  }, [kind, people.data, clinicians.data, codes.data, vitals.data, medications.data]);

  const active = kind === undefined ? null : ({
    people, providers: people, clinicians, icd: codes, cpt: codes, vitals, medications,
  } as const)[kind];

  return {
    options,
    loading: active?.isFetching ?? false,
    denied: isForbidden(active?.error),
  };
}
