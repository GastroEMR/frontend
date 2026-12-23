import { useEffect, useState } from 'react';

/**
 * The value, held back until it has stopped changing for `delay` ms.
 *
 * Used to keep a per-keystroke input from driving a request per keystroke: the
 * box stays fully responsive (it renders the raw value) while the query only
 * sees the settled text.
 *
 * The `setState` here runs from a timer, not synchronously in the effect body,
 * so it schedules one extra render after the pause rather than the cascading
 * re-render the repo's `set-state-in-effect` rule guards against.
 */
export function useDebouncedValue<T>(value: T, delay = 300): T {
  const [debounced, setDebounced] = useState(value);

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);
    // Cleared on every change, so only the last value in a burst ever lands.
    return () => clearTimeout(timer);
  }, [value, delay]);

  return debounced;
}
