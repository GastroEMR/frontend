import { isForbidden } from '../../../api/error-message';
import type { CoverageOrderEnum } from '../../../sdk/schemas';
import { useInvalidatingMutation } from '../../../hooks/use-invalidating-mutation';
import { getSchedulingAppointmentsListQueryKey } from '../../../sdk/scheduling-appointments';
import {
  getSchedulingEligibilityCheckListQueryKey,
  useSchedulingEligibilityCheckCreate,
  useSchedulingEligibilityCheckList,
} from '../../../sdk/scheduling-eligibility';

/** Runs one check; the schedule (its shield) and every eligibility history refetch with the answer. */
export const useRunEligibility = () =>
  useInvalidatingMutation(useSchedulingEligibilityCheckCreate, [
    getSchedulingAppointmentsListQueryKey(),
    getSchedulingEligibilityCheckListQueryKey(),
  ]);

/**
 * A visit's newest saved check of one policy (Primary / Secondary), for the dialogs that open on it. A check
 * that found no insurance names no policy and counts as Primary's. A refused read is `denied`, never thrown.
 */
export function useLatestEligibility(patient?: string, appointment?: string, order: CoverageOrderEnum = 'PRIMARY') {
  const enabled = Boolean(patient && appointment);
  const query = useSchedulingEligibilityCheckList(
    // shortcut: the newest 20 checks of the visit; ask the API to filter by policy if a visit is checked more often.
    { patient: patient ?? '', appointment, page_size: 20 },
    { query: { enabled } },
  );
  return {
    check: (query.data?.data.results ?? []).find((c) => (c.coverage_order || 'PRIMARY') === order) ?? null,
    isLoading: enabled && query.isLoading,
    denied: isForbidden(query.error),
  };
}
