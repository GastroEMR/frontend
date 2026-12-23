import { isForbidden } from '../../../api/error-message';
import { useDebouncedValue } from '../../../hooks/use-debounced-value';
import { getSettingsMasterCodesListQueryKey, settingsMasterCodesList } from '../../../sdk/settings-master-codes';
import { usePagedList } from '../../../hooks/use-paged-list';
import { useSettingsPracticeLocationsList } from '../../../sdk/settings-practice-locations';
import { useSettingsPracticeUsersList } from '../../../sdk/settings-practice-users';

/*
 * The masters the billing screens pick from. A refused lookup comes back as
 * `denied` so the field shows `LookupDeniedHint` and the work goes on.
 */

// ponytail: `page_size: 200` is the masters' page cap; a practice past 200
// providers / locations is truncated — swap to a search then.
const ALL = { page_size: 200 } as const;
const STALE_TIME = 5 * 60 * 1000;

/** Providers keyed by their provider profile (what a claim's rendering provider points at), not the login. */
export function useProviderOptions() {
  const query = useSettingsPracticeUsersList({ type: 'provider', ...ALL }, { query: { staleTime: STALE_TIME } });
  const options = (query.data?.data.results ?? []).flatMap((user) =>
    user.profile_uuid ? [{ key: user.profile_uuid, value: user.full_name }] : []);
  /** Each provider's NPI by profile uuid — the claim shows it beside the provider picked. */
  const npiOf = (profile: string) =>
    query.data?.data.results.find((user) => user.profile_uuid === profile)?.provider?.npi ?? '';
  return { options, npiOf, denied: isForbidden(query.error) };
}

export function useLocationOptions() {
  const query = useSettingsPracticeLocationsList({ status: 'active', ...ALL }, { query: { staleTime: STALE_TIME } });
  const options = (query.data?.data.results ?? []).map((row) => ({ key: row.uuid, value: row.name }));
  return { options, denied: isForbidden(query.error) };
}

/** Codes searched as typed: ICDs for the diagnoses, CPT / HCPCS for the lines. */
export function useCodeSearch(codeType: 'ICD' | 'CPT', search: string) {
  const term = useDebouncedValue(search.trim());
  // Starred codes first, on every page — the master's own `is_favorite`, sorted by the server.
  const params = { code_type: codeType, status: 1 as const, page_size: 20, search: term || undefined, ordering: '-is_favorite,code' };
  const list = usePagedList(getSettingsMasterCodesListQueryKey(params), settingsMasterCodesList, params, true);
  return { codes: list.rows, loading: list.isFetching, denied: isForbidden(list.error), loadMore: list.loadMore };
}
