import { useEffect, useRef } from 'react';
import { keepSessionAlive } from '../../../api/client';
import { idleLimitMs, idleRemainingMs, markActivity } from '../../../lib/idle';
import { getKioskLock } from '../../../lib/kiosk-lock';

/** What counts as "someone is here". No `mousemove`: a bumped desk is not a user. */
const ACTIVITY_EVENTS = ['pointerdown', 'keydown', 'wheel', 'touchstart', 'scroll'] as const;

/** Automatic logoff: calls `onExpire` after the idle limit passes without activity (`lib/idle`). No warning first. */
export function useIdleLogout(onExpire: () => void): void {
  const expire = useRef(onExpire);
  useEffect(() => {
    expire.current = onExpire;
  });

  useEffect(() => {
    let lastKeepAlive = Date.now();
    const onActivity = () => markActivity();
    const tick = () => {
      // A tablet handed to a patient stays signed in; the kiosk PIN guards it.
      if (getKioskLock()) {
        markActivity();
        // ponytail: one refresh per half window while locked; fine for a handful of tablets.
        if (Date.now() - lastKeepAlive > idleLimitMs() / 2) {
          lastKeepAlive = Date.now();
          void keepSessionAlive();
        }
      }
      if (idleRemainingMs() <= 0) expire.current();
    };

    for (const name of ACTIVITY_EVENTS) window.addEventListener(name, onActivity, { capture: true, passive: true });
    const timer = window.setInterval(tick, 1000);
    tick();
    return () => {
      for (const name of ACTIVITY_EVENTS) window.removeEventListener(name, onActivity, { capture: true });
      window.clearInterval(timer);
    };
  }, []);
}
