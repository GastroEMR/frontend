import { useEffect, useRef, useState } from 'react';

/**
 * `active`, held true for at least `ms` once it turns on — a loader for a request that answers
 * in 50 ms would only flicker, and the rows it brings would appear with nothing saying so.
 */
export function useMinDuration(active: boolean, ms: number) {
  const [held, setHeld] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => {
    if (!active) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the hold starts with the request it covers.
    setHeld(true);
    clearTimeout(timer.current);
    // Not cleared when `active` drops: outliving the request is the point.
    timer.current = setTimeout(() => setHeld(false), ms);
  }, [active, ms]);

  useEffect(() => () => clearTimeout(timer.current), []);

  return active || held;
}
