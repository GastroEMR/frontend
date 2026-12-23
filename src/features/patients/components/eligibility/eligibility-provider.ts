import { ApiError } from '../../../../api/client';
import { apiErrorCode, fieldErrorsFrom } from '../../../../lib/api-error';
import type { AppointmentList } from '../../../../sdk/schemas';

/** A visit that can no longer happen (backend `CLOSED_CODES`); every other status — booked, moved, asked to be moved,
 * confirmed, under way, a practice status with no code — is still on the books. */
const CLOSED_VISIT = new Set(['completed', 'cancelled', 'no_show']);

/**
 * The check was refused for its provider, so another provider may pass: our own refusal ("Select a Provider." /
 * no valid NPI) or Claim.MD's about the provider ("Provider record must be approved before eligibility can be
 * processed.", a provider not enrolled, "NPI number does not exist in NPPES database."). Other Claim.MD errors
 * (payer down, bad member ID) are not.
 */
/** Claim.MD's words for a refusal about the provider: its record, its NPI, or NPPES (the NPI registry). */
const PROVIDER_REFUSAL = /provider|\bnpi\b|nppes/i;

export function isProviderError(error: unknown): boolean {
  if ('provider' in fieldErrorsFrom(error)) return true;
  if (apiErrorCode(error) !== 'CLAIMMD_ERROR' || !(error instanceof ApiError)) return false;
  const detail = (error.body as { detail?: unknown }).detail;
  return typeof detail === 'string' && PROVIDER_REFUSAL.test(detail);
}

/** The patient's next active appointment (rows in visit order, soonest first), else null. */
export function activeVisit(rows: readonly AppointmentList[]): string | null {
  return rows.find((row) => !CLOSED_VISIT.has(row.status.system_code ?? ''))?.uuid ?? null;
}
