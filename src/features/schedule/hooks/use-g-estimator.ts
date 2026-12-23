import { useState } from 'react';
import {
  useSchedulingAppointmentsGEstimatesCreate,
  useSchedulingAppointmentsGEstimatesRetrieve,
  useSchedulingGEstimatesEligibilityCreate,
  useSchedulingGEstimatesPartialUpdate,
} from '../../../sdk/scheduling-g-estimator';
import { useDebouncedValue } from '../../../hooks/use-debounced-value';
import { usePagedList } from '../../../hooks/use-paged-list';
import { getSettingsMasterCodesListQueryKey, settingsMasterCodesList } from '../../../sdk/settings-master-codes';
import type { GEstimate, PatchedGEstimate } from '../../../sdk/schemas';

/**
 * One estimate for one appointment. Opens on the visit's last saved estimate, else the server's
 * prefilled draft (`uuid: null`, nothing saved); a draft's first save creates the row and every
 * later save — and every save of a reopened one — patches it.
 */
export function useGEstimator(appointmentUuid: string) {
  const draft = useSchedulingAppointmentsGEstimatesRetrieve(appointmentUuid, {
    query: { staleTime: 0, gcTime: 0 },
  });
  const create = useSchedulingAppointmentsGEstimatesCreate();
  const update = useSchedulingGEstimatesPartialUpdate();
  const fill = useSchedulingGEstimatesEligibilityCreate();
  const [saved, setSaved] = useState<GEstimate | null>(null);

  const save = async (data: PatchedGEstimate): Promise<GEstimate> => {
    const uuid = (saved ?? draft.data?.data)?.uuid;
    const response = uuid
      ? await update.mutateAsync({ uuid, data })
      : await create.mutateAsync({ uuid: appointmentUuid, data: data as GEstimate });
    setSaved(response.data);
    return response.data;
  };

  /** "Fetch from eligibility": the server checks the saved estimate's policy and fills its amounts. */
  const fetchEligibility = async (uuid: string): Promise<GEstimate> => {
    const response = await fill.mutateAsync({ uuid });
    setSaved(response.data);
    return response.data;
  };

  return {
    estimate: saved ?? draft.data?.data ?? null,
    failed: draft.isError,
    save,
    fetchEligibility,
    saving: create.isPending || update.isPending || fill.isPending,
  };
}

/** Active master codes of one kind as typed (debounced): CPT for a procedure line, ICD for the diagnosis —
 * 50 at a time, the next 50 as the list scrolls, until the master runs out. */
export function useCodeSearch(codeType: 'CPT' | 'ICD') {
  const [query, setQuery] = useState('');
  const term = useDebouncedValue(query.trim());
  const params = { code_type: codeType, status: 1 as const, search: term || undefined, page_size: 50 };
  const list = usePagedList(getSettingsMasterCodesListQueryKey(params), settingsMasterCodesList, params, true);
  const options = list.rows.map((code) => ({
    key: code.uuid,
    value: `${code.code} — ${code.description}`,
    chip: code.code,
    description: code.description,
    modifier: code.modifier ?? '',
  }));
  return { options, setQuery, loading: list.isFetching, loadMore: list.loadMore };
}
