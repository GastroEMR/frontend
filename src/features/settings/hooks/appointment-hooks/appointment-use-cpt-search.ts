import { useState } from 'react';
import { useDebouncedValue } from '../../../../hooks/use-debounced-value';
import { usePagedList } from '../../../../hooks/use-paged-list';
import { getSettingsMasterCodesListQueryKey, settingsMasterCodesList } from '../../../../sdk/settings-master-codes';

/** Active CPT codes as typed (debounced), 50 at a time — what an appointment type's billing codes are picked from. */
export function useCptSearch() {
  const [query, setQuery] = useState('');
  const term = useDebouncedValue(query.trim());
  const params = { code_type: 'CPT' as const, status: 1 as const, search: term || undefined, page_size: 50 };
  const list = usePagedList(getSettingsMasterCodesListQueryKey(params), settingsMasterCodesList, params, true);
  const options = list.rows.map((code) => ({ key: code.uuid, value: `${code.code} — ${code.description}`, chip: code.code }));
  return { options, setQuery, loading: list.isFetching, loadMore: list.loadMore };
}
