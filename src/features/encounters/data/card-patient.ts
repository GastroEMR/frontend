import type { PatientCard as PatientCardData, PatientDetail } from '../../../sdk/schemas';

/**
 * The patient card wants one shape; a clinical visit has the chart's record and
 * the booking, so it is assembled here — and here rather than in either screen,
 * because the visit and its summary print the same card.
 *
 * Allergies stay empty until the clinical encounter endpoints carry them, as
 * the procedure encounter's do.
 */
export function toCardPatient(
  detail: PatientDetail | null,
  fallbackName: string,
  fallbackMrn: string,
): PatientCardData {
  const policy = detail?.insurances?.[0] as { payer_name?: string; payer_type?: string } | undefined;
  return {
    uuid: detail?.uuid ?? '',
    name: detail ? `${detail.first_name} ${detail.last_name}`.trim() : fallbackName,
    mrn: detail?.mrn ?? fallbackMrn,
    date_of_birth: detail?.dob ?? null,
    // Only the procedure consent pad reads this; the clinical visit's card never signs a consent.
    is_minor: false,
    birth_sex: detail?.birth_sex ?? '',
    phone: detail?.mobile_phone ?? '',
    insurance: [policy?.payer_name, policy?.payer_type].filter(Boolean).join(' — '),
    allergies: [],
    no_known_allergies: false,
  };
}
