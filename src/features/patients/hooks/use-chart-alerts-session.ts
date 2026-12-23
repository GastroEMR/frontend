import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';

/** The patient whose alert digest was acknowledged in this tab, so a refresh of the chart does not bring it back. */
const KEY = 'chart-alerts-seen';

// Storage can be blocked (private mode, site data off): then the digest just reappears on refresh.
export const chartAlertsSeen = {
  is: (uuid: string) => {
    try {
      return sessionStorage.getItem(KEY) === uuid;
    } catch {
      return false;
    }
  },
  set: (uuid: string) => {
    try {
      sessionStorage.setItem(KEY, uuid);
    } catch {
      /* ignore */
    }
  },
  clear: () => {
    try {
      sessionStorage.removeItem(KEY);
    } catch {
      /* ignore */
    }
  },
};

/**
 * Ends the chart's alert session (KAN-2037) once the user leaves the chart for
 * anything but the encounter pages it opens (visit summary, note editor), so
 * coming back from those keeps the digest dismissed while reopening the chart
 * later shows it again (KAN-109 AC5). Mounted in the app shell, which outlives both.
 */
export function useChartAlertsSession() {
  const { pathname } = useLocation();
  useEffect(() => {
    if (!/^\/(patients|encounters)\/./.test(pathname)) chartAlertsSeen.clear();
  }, [pathname]);
}
