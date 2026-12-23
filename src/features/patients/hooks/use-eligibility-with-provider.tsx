import { useState } from 'react';
import { schedulingAppointmentsList } from '../../../sdk/scheduling-appointments';
import type { EligibilityCheckRequest, EligibilityCheckResponse } from '../../../sdk/schemas';
import { eligibilityErrorMessage } from '../components/eligibility/eligibility-benefits';
import { activeVisit, isProviderError } from '../components/eligibility/eligibility-provider';
import EligibilityProviderDialog from '../components/eligibility/eligibility-provider-dialog';
import type { useEligibilityCheck } from './use-eligibility-checks';

/** Any screen's eligibility mutation: each invalidates its own lists, all post the same request. */
type EligibilityMutation = ReturnType<typeof useEligibilityCheck>;

/** A check waiting on the user's provider, with why the last provider was refused. */
interface ProviderPick {
  request: EligibilityCheckRequest;
  reason: string;
}

/** Why the dialog opens when the patient has no visit to check for. */
export const NO_VISIT_REASON = 'This patient has no upcoming appointment. Select a provider to check eligibility.';

/**
 * Runs an eligibility check for an appointment, with that appointment's provider, the same on every screen:
 * 1. the visit the screen names (`appointment`: the claim's, the encounter's, the booking's), else the patient's
 *    active (upcoming) appointment — the API then takes the visit's provider (and its day, unless `date` is sent);
 * 2. no such visit, or the visit's provider refused (no valid NPI, or Claim.MD: "Provider record must be
 *    approved…") — the Change Provider dialog (`providerDialog`, rendered by the screen) asks for one, saying why;
 *    a pick refused again keeps it open with the new reason. Never another provider without asking.
 * A screen that already names its `provider` (the schedule's details) is checked with it as is.
 * Any other failure (payer down, timeout, bad member ID) goes to `onError`: another provider would not fix it.
 */
export function useEligibilityWithProvider({ run, onResult, onError }: {
  run: EligibilityMutation;
  /** The answer, with the request it was asked as (`provider` set when one was swapped in). */
  onResult: (check: EligibilityCheckResponse, request: EligibilityCheckRequest) => void;
  onError: (message: string) => void;
}) {
  const [finding, setFinding] = useState(false);
  const [picking, setPicking] = useState<ProviderPick | null>(null);

  const send = async (request: EligibilityCheckRequest, provider?: string) => {
    const data = provider ? { ...request, provider } : request;
    onResult((await run.mutateAsync({ data })).data, data);
  };

  /** `null` once answered; the provider's refusal (its sentence) to try another; any other failure is thrown. */
  const tryWith = async (request: EligibilityCheckRequest, provider?: string) => {
    try {
      await send(request, provider);
      return null;
    } catch (e) {
      if (!isProviderError(e)) throw e;
      return eligibilityErrorMessage(e);
    }
  };

  /** The patient's next active appointment, else null (a role that may not read the schedule picks the provider). */
  const upcomingVisit = async (patient: string) => {
    try {
      const { data } = await schedulingAppointmentsList({ patient, when: 'upcoming', ordering: 'upcoming', page_size: 20 });
      return activeVisit(data.results);
    } catch {
      return null;
    }
  };

  /** Resolves once answered, handed to the dialog, or failed (reported through `onError`). */
  const check = async (asked: EligibilityCheckRequest) => {
    setFinding(true);
    try {
      let request = asked;
      if (!request.appointment && !request.provider) {
        const visit = await upcomingVisit(request.patient);
        if (!visit) {
          setPicking({ request, reason: NO_VISIT_REASON });
          return;
        }
        request = { ...request, appointment: visit };
      }
      const reason = await tryWith(request);
      if (reason !== null) setPicking({ request, reason });
    } catch (e) {
      onError(eligibilityErrorMessage(e));
    } finally {
      setFinding(false);
    }
  };

  /** The user's provider: the check runs with it; a failure is thrown for the dialog to show. */
  const pick = async (provider: string) => {
    if (!picking) return;
    await send(picking.request, provider);
    setPicking(null);
  };

  const providerDialog = picking && (
    <EligibilityProviderDialog
      date={picking.request.date ?? undefined}
      reason={picking.reason}
      onPick={pick}
      onClose={() => setPicking(null)}
    />
  );

  return {
    check,
    providerDialog,
    /** The check is running (the payer is being asked) and no dialog is waiting on the user. */
    isPending: (run.isPending || finding) && !picking,
    /** Busy in any way — a row action stays disabled. */
    isBusy: run.isPending || finding || picking !== null,
  };
}
