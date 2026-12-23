import { useMemo } from 'react';
import { hasAny, usePermissions } from '../../auth/hooks/use-permissions';
import type { PermissionRequirement } from '../../navbar/nav-items';
import { QUICK_ACTIONS } from '../constants/quick-actions';

/**
 * What each widget needs: every entry must pass (an entry that is a list
 * passes on any one of its codes). The module code keeps a role that lacks the
 * module from seeing its figures; the `dashboard.*` code is the widget switch.
 */
export const DASHBOARD_CODES = {
  apptTiles: ['schedule.view_calendar'],
  schedule: ['dashboard.view_my_schedule', 'schedule.view_calendar'],
  tasksTile: ['tasks.view_tasks'],
  // What `timeclock/shifts/` itself requires.
  hoursTile: ['reports.view_own_time'],
  messages: ['dashboard.view_messages_widget', 'communications.view_chats'],
  quickActions: ['dashboard.use_quick_actions'],
} satisfies Record<string, PermissionRequirement[]>;

export type DashboardWidgets = Record<keyof typeof DASHBOARD_CODES, boolean>;

/** Which widgets a role sees. Pure, so the matrix is testable without React. */
export function widgetsFor(granted: readonly string[]): DashboardWidgets {
  const all = (requirements: PermissionRequirement[]) => requirements.every((r) => hasAny(granted, r));
  return {
    apptTiles: all(DASHBOARD_CODES.apptTiles),
    schedule: all(DASHBOARD_CODES.schedule),
    tasksTile: all(DASHBOARD_CODES.tasksTile),
    hoursTile: all(DASHBOARD_CODES.hoursTile),
    messages: all(DASHBOARD_CODES.messages),
    quickActions: all(DASHBOARD_CODES.quickActions) && QUICK_ACTIONS.some((a) => hasAny(granted, a.permission)),
  };
}

export interface DashboardGrid {
  /** The lg column template; `undefined` is a single column. */
  columns?: string;
  /** Messages and/or quick actions stacked in the right-hand rail beside the schedule. */
  rail: boolean;
  /** Quick actions drawn as a full-width strip above the schedule. */
  quickStrip: boolean;
}

const TWO_UP = 'minmax(0, 1fr) 460px';

/**
 * The grid for whatever is visible, so a hidden card leaves no hole. Quick
 * actions alone in the rail would leave a tall empty column under a short
 * card, so without Messages it moves above the schedule as a strip instead.
 */
export function dashboardGrid({ schedule, messages, quickActions }: Pick<DashboardWidgets, 'schedule' | 'messages' | 'quickActions'>): DashboardGrid {
  if (schedule && messages) return { columns: TWO_UP, rail: true, quickStrip: false };
  if (schedule) return { columns: undefined, rail: false, quickStrip: quickActions };
  if (messages && quickActions) return { columns: TWO_UP, rail: false, quickStrip: false };
  return { columns: undefined, rail: false, quickStrip: false };
}

/** The signed-in role's widgets; re-evaluates when `useMe` refreshes the codes. */
export function useDashboardWidgets(): DashboardWidgets {
  const granted = usePermissions();
  return useMemo(() => widgetsFor(granted), [granted]);
}
