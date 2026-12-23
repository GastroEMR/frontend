import { keepPreviousData } from '@tanstack/react-query';
import { useInvalidatingMutation } from '../../../hooks/use-invalidating-mutation';
import {
  getSchedulingEligibilityCheckListQueryKey,
  useSchedulingEligibilityCheckCreate,
  useSchedulingEligibilityCheckList,
} from '../../../sdk/scheduling-eligibility';
import type { PageParams } from './use-chart-page';

/** One page of a policy's eligibility checks, newest first (the server's order). */
export function useEligibilityHistory(patientUuid: string, insuranceUuid: string, page: PageParams) {
  const query = useSchedulingEligibilityCheckList(
    { patient: patientUuid, insurance: insuranceUuid, ...page },
    { query: { placeholderData: keepPreviousData } },
  );
  return {
    rows: query.data?.data.results ?? [],
    count: query.data?.data.count ?? 0,
    isLoading: query.isLoading,
    error: query.error,
  };
}

/** A policy's newest check (the server sorts newest first); off while `enabled` is false so a role without access sends nothing. */
export function useLatestPolicyEligibility(patientUuid: string, insuranceUuid: string, enabled: boolean) {
  const query = useSchedulingEligibilityCheckList(
    { patient: patientUuid, insurance: insuranceUuid, page_size: 1 },
    { query: { enabled: enabled && Boolean(patientUuid && insuranceUuid) } },
  );
  return { latest: query.data?.data.results[0] ?? null, isLoading: query.isLoading };
}

/** Checks one saved policy now; the history under it refetches with the new answer on top. */
export const useEligibilityCheck = () =>
  useInvalidatingMutation(useSchedulingEligibilityCheckCreate, getSchedulingEligibilityCheckListQueryKey());
