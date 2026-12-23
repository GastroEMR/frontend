import { useEffect, useSyncExternalStore } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import {
  getActivePatientUuid,
  setActivePatientUuid,
  subscribeActivePatient,
} from '../../../api/active-patient';
import {
  getPatientPortalProfileChartsListQueryKey,
  usePatientPortalProfileChartsList,
} from '../../../sdk/patient-portal-profile';
import type { PortalChart } from '../../../sdk/schemas';

/** Orval keys every query by its path, so the prefix IS "the portal's data". */
const PORTAL_KEY_PREFIX = '/api/patient-portal/';
const [CHARTS_KEY] = getPatientPortalProfileChartsListQueryKey();

/**
 * Which records this account can open, and which one it is looking at.
 *
 * A guarantor — a parent — reaches their own record plus any they are
 * responsible for. Everybody else reaches exactly one, and the switcher hides
 * itself entirely for them (`charts.length <= 1`), so an ordinary patient sees
 * the top bar they have always seen.
 */

/**
 * The record to show when the stored choice cannot be honoured.
 *
 * Three cases reach this, and they are why it is a function with a test rather
 * than a `??` at the call site: nothing stored yet (a first visit), a uuid for
 * a record that is no longer in the list (a child turned 18, a chart was
 * archived, the guarantor link was ended), and a uuid left in this browser by
 * a DIFFERENT account that signed in here before — the case a shared home
 * computer makes real. Falling back to "your own record" is right for all
 * three; the first row covers a guarantor who has no record of their own.
 */
export function resolveActiveChart(
  charts: PortalChart[],
  storedUuid: string | null,
): PortalChart | null {
  if (charts.length === 0) return null;
  const stored = storedUuid
    ? charts.find((chart) => chart.patient_uuid === storedUuid)
    : undefined;
  return stored ?? charts.find((chart) => chart.is_self) ?? charts[0];
}

/**
 * Is the remembered choice one the server no longer offers?
 *
 * `resolveActiveChart` falls back for DISPLAY, but `client.ts` reads the stored
 * value straight out of the module — so a stale uuid left in place would show
 * you your own name in the switcher while every request still carried the old
 * one and came back 404. The two have to be reconciled, not just papered over.
 *
 * An empty list is never "stale": that is a load that has not happened, or an
 * account with nothing to show, and clearing on it would throw away a good
 * choice every time the query refetches.
 */
export function isStoredChartStale(
  charts: PortalChart[],
  storedUuid: string | null,
): boolean {
  if (!storedUuid || charts.length === 0) return false;
  return !charts.some((chart) => chart.patient_uuid === storedUuid);
}

export function useActivePatientUuid(): string | null {
  return useSyncExternalStore(
    subscribeActivePatient,
    getActivePatientUuid,
    // Server snapshot: there is no localStorage while rendering on a server,
    // and "no choice yet" is the right answer there.
    () => null,
  );
}

export function usePortalCharts() {
  const queryClient = useQueryClient();
  const storedUuid = useActivePatientUuid();
  const query = usePatientPortalProfileChartsList();

  // Held separately from the `?? []` default below: this reference is the one
  // TanStack Query caches, so it is stable between renders and safe to depend
  // on. The default creates a fresh array every render and is not.
  const chartData = query.data?.data;
  const charts = chartData ?? [];
  const active = resolveActiveChart(charts, storedUuid);

  /*
   * Forget a choice the server no longer offers — a child who turned 18, a
   * chart that was archived, a guarantor link that ended, or a uuid another
   * account left in this browser.
   *
   * An effect, and deliberately so. This writes to a module OUTSIDE React, and
   * doing it during render would make rendering the component change the world.
   * It is not `setState`, so the rule that keeps `useEffect` out of this
   * feature's layout (`react-hooks/set-state-in-effect`) does not apply — and
   * `setActivePatientUuid` ignores a write that changes nothing, so this
   * settles after one pass instead of looping.
   */
  useEffect(() => {
    if (isStoredChartStale(chartData ?? [], storedUuid)) setActivePatientUuid(null);
  }, [chartData, storedUuid]);

  /**
   * Point the portal at another record.
   *
   * TWO STEPS, AND THE ORDER IS THE WHOLE THING. The uuid is set FIRST so the
   * header is already correct when anything refetches; dropping the cache first
   * would let a refetch fire with the OLD header and repopulate it with the
   * previous patient's data under the new name.
   *
   * `removeQueries`, not `invalidateQueries`: invalidate keeps serving the
   * stale rows while it refetches, and stale rows here are one person's
   * medication list under another person's name. Removing forces a loading
   * state, which is the honest thing to show.
   *
   * Every portal query key starts with its `/api/patient-portal/` path, so one
   * prefix match covers every section that exists or ever will — and reaches
   * none of the EHR's, which share this bundle.
   *
   * The chart LIST is the one exception, and it is excluded rather than
   * forgotten: it is scoped to the account, not to the record being read, so
   * it cannot go stale here — and dropping it would empty the switcher of its
   * own options at the exact moment somebody is using it.
   */
  const selectChart = (uuid: string) => {
    setActivePatientUuid(uuid);
    queryClient.removeQueries({
      predicate: (cached) => {
        const [key] = cached.queryKey;
        return (
          typeof key === 'string' &&
          key.startsWith(PORTAL_KEY_PREFIX) &&
          key !== CHARTS_KEY
        );
      },
    });
  };

  return {
    charts,
    active,
    selectChart,
    /** One record is not a choice — the switcher renders nothing. */
    canSwitch: charts.length > 1,
    isLoading: query.isPending,
  };
}
