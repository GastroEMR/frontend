/** Chat list quick filters — multi-select, mirrored in the URL (`?filter=urgent&filter=unread`). */
export const CHAT_FILTERS = ['Urgent', 'Unread'] as const;
export type ChatFilter = (typeof CHAT_FILTERS)[number];

export function toggleChatFilter(current: readonly ChatFilter[], option: ChatFilter): ChatFilter[] {
  return current.includes(option)
    ? current.filter((item) => item !== option)
    : [...current, option];
}

/** `?filter=urgent&filter=unread` → the filters it names; unknown values are ignored. */
export function chatFiltersFromUrl(params: URLSearchParams): ChatFilter[] {
  const values = params.getAll('filter');
  return CHAT_FILTERS.filter((option) => values.includes(option.toLowerCase()));
}

export function chatFilterParams(filters: readonly ChatFilter[]) {
  return {
    ...(filters.includes('Urgent') ? { urgent: true } : {}),
    ...(filters.includes('Unread') ? { unread: true } : {}),
  };
}
