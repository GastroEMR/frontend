import type { MedicalHistoryBody, SocialHistoryBody, SurgicalHistoryBody } from '../../hooks/use-patient-history';
import type { AllergyFormValues } from './allergy-form-schema';
import type { DiagnosisFormValues } from './diagnosis-form-schema';
import type { MedicalHistoryValues, SocialHistoryValues, SurgicalHistoryValues } from './history-form-schemas';

/** Form values as the API's write bodies, shared by the chart's History tab and the encounter rail. */
export const medicalBody = (values: MedicalHistoryValues): Omit<MedicalHistoryBody, 'appointment'> => ({
  condition: values.condition, status: values.status, onset_date: values.onsetDate || null, note: values.note,
  resolved_date: values.resolvedDate || null,
});

export const surgicalBody = (values: SurgicalHistoryValues): Omit<SurgicalHistoryBody, 'appointment'> => ({
  procedure: values.procedure === 'Other' ? (values.otherProcedure ?? '').trim() : values.procedure,
  procedure_date: values.date, surgeon: values.surgeon, facility: values.facility, note: values.note,
});

export const diagnosisBody = (values: DiagnosisFormValues) => ({
  icd: values.icdUuid, diagnosis_type: values.type, status: values.status, onset_date: values.onsetDate,
  resolve_date: values.resolveDate || null, note: values.note,
});

export const allergyBody = (values: AllergyFormValues) => ({
  allergen: values.allergen, allergy_type: values.type, severity: values.severity, reaction: values.reaction,
  status: values.status, onset_date: values.onsetDate || null, note: values.note,
});

/** A hidden quantity (answer changed to "Never", say) is cleared by the API. */
export const socialBody = (values: SocialHistoryValues): Omit<SocialHistoryBody, 'problem_type' | 'appointment'> => ({
  response: values.response,
  detail: values.detail,
  packs_per_day: values.packsPerDay || null,
  years_smoked: values.yearsSmoked ? Number(values.yearsSmoked) : null,
  drinks_per_week: values.drinksPerWeek ? Number(values.drinksPerWeek) : null,
});
