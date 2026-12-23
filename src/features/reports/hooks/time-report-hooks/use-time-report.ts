import type { Dayjs } from '../../../../lib/dayjs';
import { useQueryClient } from '@tanstack/react-query';
import { getSession } from '../../../auth/auth-storage';
import { useSnackbar } from '../../../../hooks/use-snackbar';
import { useSettingsPracticeUsersList } from '../../../../sdk/settings-practice-users';
import {
  getTimeclockShiftsListQueryKey,
  useTimeclockShiftsList,
  useTimeclockShiftsManualCreate,
  useTimeclockShiftsPartialUpdate,
} from '../../../../sdk/timeclock';
import type { ManualEntry, PatchedShiftAdjust } from '../../../../sdk/schemas';
import {
  DEFAULT_PERIOD,
  type Period,
} from '../../constants/time-report-constants/time-report-constants';
import { describeApiError } from '../../../../lib/api-error';
import {
  buildRows,
  byEmployee,
  inRange,
  totalsOf,
  type DateRange,
} from './time-report-math';
import { useCan } from '../../../auth/hooks/use-permissions';

/** What the Filters panel collects, and what the URL carries. */
export interface ReportFilters {
  period: Period;
  /** A custom range's ends; `null` until the reader picks one (KAN-1732) — never prefilled. */
  from: Dayjs | null;
  to: Dayjs | null;
  employee: string | null;
}

/** What Clear resets to — the custom dates too, so Custom reopens blank (KAN-2538). */
export const EMPTY_REPORT_FILTERS: Partial<ReportFilters> = {
  period: DEFAULT_PERIOD,
  from: null,
  to: null,
  employee: null,
};

/** How many questions this reader has answered away from the default. */
export const activeFilterCount = (filters: ReportFilters): number =>
  (filters.period === DEFAULT_PERIOD ? 0 : 1) + (filters.employee ? 1 : 0);

export interface Employee {
  uuid: string;
  name: string;
  role: string;
}

interface Options {
  range: DateRange;
  /** Employee uuid, or `null` for everyone the caller may see. */
  employee: string | null;
  exceptionsOnly: boolean;
}

/**
 * The report: who the caller is allowed to see, the shifts in the range, and
 * everything the tiles and tables print.
 *
 * Scope is the backend's rule mirrored: `reports.view_all_time` reads the
 * practice, anyone else their own timesheet; `reports.edit_time_entry` adds
 * and corrects entries.
 */
export function useTimeReport({ range, employee, exceptionsOnly }: Options) {
  const me = getSession();
  const queryClient = useQueryClient();
  const { showSuccess, showError, snackbar } = useSnackbar();

  const isAdmin = useCan('reports.view_all_time');
  const canEdit = useCan('reports.edit_time_entry');
  // Only the Employee filter and the entry drawer pick from the staff list; nobody else fetches it.
  const usersQuery = useSettingsPracticeUsersList(
    { page_size: 200, ordering: 'last_name' },
    { query: { enabled: isAdmin || canEdit } },
  );
  const employees: Employee[] = (usersQuery.data?.data.results ?? []).map((user) => ({
    uuid: user.uuid,
    name: user.full_name || user.email,
    role: user.role,
  }));

  const params = {
    since: range.from.toISOString(),
    until: range.to.toISOString(),
    ...(isAdmin ? { user: employee ?? 'all' } : {}),
  };
  // Never waits on the staff list: a reader refused that list still gets their own shifts.
  const shiftsQuery = useTimeclockShiftsList(params);

  const now = new Date();
  const allRows = buildRows(shiftsQuery.data?.data ?? [], now);
  // A shift still on the clock (clocked in today, not out yet) is not time worked yet: it stays out of
  // every figure, table, CSV and printout until it is clocked out.
  const visible = allRows.filter((row) => inRange(row, range) && row.status !== 'running');
  const exceptions = visible.filter((row) => row.status === 'needs_review');
  const rows = exceptionsOnly ? exceptions : visible;

  const addEntry = useTimeclockShiftsManualCreate({
    mutation: {
      onSuccess: (result) => {
        void queryClient.invalidateQueries({ queryKey: getTimeclockShiftsListQueryKey() });
        showSuccess(`Entry added — ${result.data.employee.full_name}.`);
      },
      onError: (error: unknown) => showError(describeApiError(error, 'Could not add the entry.')),
    },
  });

  const adjustEntry = useTimeclockShiftsPartialUpdate({
    mutation: {
      onSuccess: (result) => {
        void queryClient.invalidateQueries({ queryKey: getTimeclockShiftsListQueryKey() });
        showSuccess(`Entry updated — ${result.data.employee.full_name}.`);
      },
      onError: (error: unknown) => showError(describeApiError(error, 'Could not update the entry.')),
    },
  });

  return {
    isAdmin,
    /** Whose timesheet this is when it can only be the caller's own. */
    scopeLabel: isAdmin ? 'All employees' : me?.full_name || me?.email || 'My time',
    employees: isAdmin ? employees : employees.filter((row) => row.uuid === me?.uuid),
    rows,
    exceptions,
    totals: totalsOf(rows),
    byEmployee: byEmployee(rows),
    isLoading: shiftsQuery.isLoading,
    addEntry: (data: ManualEntry) => addEntry.mutateAsync({ data }),
    isAdding: addEntry.isPending || adjustEntry.isPending,
    adjustEntry: (uuid: string, data: PatchedShiftAdjust) => adjustEntry.mutateAsync({ uuid, data }),
    snackbar,
  };
}
