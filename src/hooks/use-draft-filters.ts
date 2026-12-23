import { useState } from 'react';

/**
 * Filter panels edit a local draft; `onDone` applies it to the list and
 * closes. Popovers unmount their content on close, so the draft starts from
 * the live filters every time they open.
 */
export function useDraftFilters<T>({
  filters,
  onChange,
  onDone,
}: {
  filters: T;
  onChange: (next: T) => void;
  onDone?: () => void;
}) {
  const [draft, setDraft] = useState(filters);
  return {
    filters: draft,
    onChange: setDraft,
    onDone: () => {
      onChange(draft);
      onDone?.();
    },
  };
}
