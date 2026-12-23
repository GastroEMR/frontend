import { useState } from 'react';
import { useQueries } from '@tanstack/react-query';
import type { AutoCompleteOption } from '../components/common';
import { payerOptions } from '../lib/payer-options';
import {
  getSettingsMasterPayersRetrieveQueryOptions,
  useSettingsMasterPayersList,
} from '../sdk/settings-master-payers';
import { useDebouncedValue } from './use-debounced-value';

/*
 * The payer master is Claim.MD's whole list (4,000+ rows), so no picker loads
 * it: every one searches it as typed.
 */

/**
 * Active payers matching what was typed (name or Payer ID) — optionally of one type (exact) —
 * favorites first, as autocomplete options. Favorites are their own small
 * query: the list cannot be ordered by them, and they belong on top before
 * anything is typed.
 */
export function usePayerSearch(search: string, payerType = '') {
  const term = useDebouncedValue(search.trim());
  const params = { status: 1, page_size: 50, ordering: 'name', search: term || undefined, payer_type: payerType || undefined } as const;
  const favorites = useSettingsMasterPayersList({ ...params, is_favorite: true });
  const matches = useSettingsMasterPayersList(params);
  const rows = [...(favorites.data?.data.results ?? []), ...(matches.data?.data.results ?? [])];
  return {
    options: payerOptions(rows),
    /** The rows behind `options`, for a picker that shows more than the name (the Payer ID). */
    payers: [...new Map(rows.map((payer) => [payer.uuid, payer])).values()],
    loading: favorites.isFetching || matches.isFetching,
  };
}

/** Payer names by uuid, for the ids a record holds that no search page may. */
export function usePayerNames(uuids: string[]): Map<string, string> {
  const results = useQueries({ queries: uuids.map((uuid) => getSettingsMasterPayersRetrieveQueryOptions(uuid)) });
  return new Map(results.flatMap(({ data }) => (data ? [[data.data.uuid, data.data.name] as const] : [])));
}

/** `CustomMultiAutoComplete` props for a filter that holds payer uuids; a pick keeps its name after the search moves on. */
export function usePayerMultiPick(value: string[], onChange: (uuids: string[]) => void) {
  const [search, setSearch] = useState('');
  const { options, loading } = usePayerSearch(search);
  const names = usePayerNames(value);
  return {
    options,
    loading,
    onInputChange: setSearch,
    value: value.map((key) => ({ key, value: options.find((o) => o.key === key)?.value ?? names.get(key) ?? '' })),
    onChange: (picked: AutoCompleteOption[]) => onChange(picked.map((option) => option.key)),
  };
}
