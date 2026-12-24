import { useState, type ReactNode } from 'react';
import { Box, Skeleton, Stack, Typography } from '@mui/material';
import dayjs from '../../../lib/dayjs';
import { ListEmptyState, PillTabs, StatTiles, type PillTabOption, type StatTile } from '../../../components/common';
import { useSnackbar } from '../../../hooks/use-snackbar';
import { useSettingsPracticeLocationsList } from '../../../sdk/settings-practice-locations';
import { palette } from '../../../theme/palette';
import { getSession } from '../../auth/auth-storage';
import { useCan } from '../../auth/hooks/use-permissions';
import {
  AppointmentDetailsDialog, CancelAppointmentDialog, CancelRescheduleRequestDialog, RescheduleAppointmentDialog,
  TriageDrawer, useStartVisit, type AppointmentRow,
} from '../../schedule';
import type { DashboardBusinessUnit } from '../types';
import AgentApprovalsCard from '../components/agent-approvals-card';
import MessagesCard from '../components/messages-card';
import QuickActionsCard from '../components/quick-actions-card';
import ScheduleCard from '../components/schedule-card/schedule-card';
import { useDashboardDay } from '../hooks/use-dashboard-day';
import { useDashboardThreads } from '../hooks/use-dashboard-threads';
import { dashboardGrid, useDashboardWidgets } from '../hooks/use-dashboard-widgets';
import { useTaskSummary } from '../../tasks';
import { DATE_FORMAT } from '../../../lib/formatters';

/** Lets the one scrolling card fill the rest of the column (a grid row stretches; a flex child would not). */
const fillSx = { flex: 1, minHeight: 0, display: 'grid', gridTemplateRows: 'minmax(0, 1fr)' } as const;

const LOCATION_TABS: readonly PillTabOption<DashboardBusinessUnit>[] = [
  { value: 'ASC', label: 'ASC' },
  { value: 'Clinic', label: 'Clinic' },
];

/**
 * KAN-1842: the picked unit outlives a refresh, a trip to another page and a
 * sign-out — per user, in this browser (signing out never clears it), so a
 * colleague on the same machine keeps their own. Storage can be blocked
 * (private mode); then it is ASC, as before.
 */
const unitKey = () => `dakota.dashboardUnit.${getSession()?.uuid ?? 'anon'}`;
const savedUnit = (): DashboardBusinessUnit => {
  try {
    const saved = localStorage.getItem(unitKey());
    return LOCATION_TABS.some((t) => t.value === saved) ? (saved as DashboardBusinessUnit) : 'ASC';
  } catch { return 'ASC'; }
};
const saveUnit = (unit: DashboardBusinessUnit) => {
  try { localStorage.setItem(unitKey(), unit); } catch { /* blocked storage: the pick lasts this visit only */ }
};

/**
 * Dashboard landing page: the signed-in account's day at one unit. The shared
 * AppLayout provides the navbar, so this page only renders its own content, and
 * its `main` is the scroller — the page fits the viewport and each card
 * scrolls on its own.
 *
 * What shows is the role's: a widget whose codes it lacks is not rendered and
 * sends no request, and the grid closes up around it (`dashboardGrid`).
 */
export default function DashboardPage() {
  const [businessUnit, setUnit] = useState<DashboardBusinessUnit>(savedUnit);
  const setBusinessUnit = (unit: DashboardBusinessUnit) => { setUnit(unit); saveUnit(unit); };
  const w = useDashboardWidgets();
  // The tile opens the patient list only for a role that may see it (the nav item's code).
  const canOpenPatients = useCan('patients.view_directory');
  const dash = useDashboardDay(businessUnit, { appointments: w.apptTiles, schedule: w.schedule });
  const tasks = useTaskSummary(w.tasksTile);
  const messages = useDashboardThreads(w.messages);
  const grid = dashboardGrid(w);
  const value = (n: ReactNode, loading: boolean) =>
    loading ? <Skeleton variant="text" width={40} sx={{ display: 'inline-block' }} /> : n;

  // KAN-1836: the tiles drill in. Today's Appointments opens the schedule on today, as a day, at this
  // unit's locations; Today's Patients opens the directory on exactly the charts counted.
  const locations = useSettingsPracticeLocationsList({ page_size: 200 }, { query: { enabled: w.apptTiles, staleTime: 5 * 60 * 1000 } });
  const unitLocations = (locations.data?.data.results ?? []).filter((row) => row.business_unit === businessUnit);
  const scheduleParams = new URLSearchParams([['date', dayjs().format('YYYY-MM-DD')], ['calendar', 'day'], ...unitLocations.map((row) => ['loc', row.uuid])]);
  const patientParams = new URLSearchParams(dash.todayCounts.patientUuids.map((uuid) => ['uuid', uuid]));

  // The schedule's own drawer and dialogs, so an appointment is opened here, not on another page.
  const { showError, showSuccess, snackbar } = useSnackbar();
  const [detailUuid, setDetailUuid] = useState<string | null>(null);
  const [rescheduling, setRescheduling] = useState<AppointmentRow | null>(null);
  const [cancelling, setCancelling] = useState<AppointmentRow | null>(null);
  const [declining, setDeclining] = useState<AppointmentRow | null>(null);
  const [triaging, setTriaging] = useState<AppointmentRow | null>(null);
  const startVisit = useStartVisit(showError, setTriaging, (row) => setDetailUuid(row.uuid));
  const done = (close: () => void) => (message: string) => { close(); showSuccess(message); };

  const tiles: StatTile[] = [
    ...(w.apptTiles
      ? [
          { label: "Today's Appointments", value: value(dash.todayCounts.appointments, dash.countsLoading), icon: 'calendar_month', tone: 'brand', to: `/schedule?${scheduleParams}` },
          {
            label: "Today's Patients", value: value(dash.todayCounts.patients, dash.countsLoading), icon: 'group', tone: 'info',
            ...(canOpenPatients && dash.todayCounts.patientUuids.length ? { to: `/patients?${patientParams}` } : {}),
          },
        ] satisfies StatTile[]
      : []),
    ...(w.tasksTile
      ? [{ label: 'My Open Tasks', value: value(tasks.summary?.my_open ?? 0, tasks.isLoading), icon: 'assignment', tone: 'warning', to: '/task-management?tab=mine&status=open,in_progress,overdue' }] satisfies StatTile[]
      : []),
    ...(w.hoursTile
      ? [{ label: 'Hours Today', value: value(dash.hoursToday, dash.hoursLoading), icon: 'schedule', tone: 'neutral' }] satisfies StatTile[]
      : []),
  ];
  const nothing = !tiles.length && !w.schedule && !w.messages && !w.quickActions;

  const schedule = w.schedule && (
    <ScheduleCard
      day={dash.day}
      appointments={dash.appointments}
      windows={dash.windows}
      blocked={dash.blocked}
      bounds={dash.bounds}
      rotaKnown={dash.rotaKnown}
      showProvider={!dash.isProvider}
      isLoading={dash.scheduleLoading}
      isToday={dash.isToday}
      onPrevDay={dash.prevDay}
      onNextDay={dash.nextDay}
      onToday={dash.goToday}
      onOpen={setDetailUuid}
    />
  );
  const inbox = w.messages && (
    <MessagesCard threads={messages.threads} unread={messages.unread} isLoading={messages.isLoading} />
  );
  const quick = w.quickActions && <QuickActionsCard strip={grid.quickStrip} />;

  return (
    // Below lg the page grows with its content (main scrolls); the fit-the-viewport layout is desktop-only.
    <Box sx={{ p: { xs: 2, lg: 3 }, height: { lg: '100%' }, display: 'flex', flexDirection: 'column', gap: 2, boxSizing: 'border-box' }}>
      <Typography component="h1" sx={{ position: 'absolute', width: '1px', height: '1px', overflow: 'hidden', clip: 'rect(0 0 0 0)', whiteSpace: 'nowrap' }}>
        Dashboard
      </Typography>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 2, flexWrap: 'wrap' }}>
        {(w.apptTiles || w.schedule) && (
          <PillTabs value={businessUnit} options={LOCATION_TABS} onChange={setBusinessUnit} ariaLabel="Location type" />
        )}
        <Typography sx={{ fontSize: 14, color: palette.neutral['50'], ml: 'auto' }}>
          Welcome back, {getSession()?.full_name ?? ''} · {dayjs().format(`dddd, ${DATE_FORMAT}`)}
        </Typography>
      </Box>
      {tiles.length > 0 && <StatTiles tiles={tiles} columns={tiles.length} />}
      <AgentApprovalsCard />
      {nothing && (
        <ListEmptyState icon="home" title="Nothing to show here yet" text="Your role has no dashboard widgets. Ask your practice admin for access." />
      )}
      {grid.columns ? (
        // `minmax(0, 1fr)`: the row is the space left on screen. An auto row grew to the schedule's full day,
        // so the card never scrolled; now its body scrolls and it lines up with the Messages column.
        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', lg: grid.columns }, gridTemplateRows: { lg: 'minmax(0, 1fr)' }, gap: 2, flex: 1, minHeight: 0 }}>
          {schedule || inbox}
          {grid.rail ? (
            <Stack spacing={2} sx={{ minHeight: 0 }}>
              {inbox && <Box sx={fillSx}>{inbox}</Box>}
              {quick}
            </Stack>
          ) : (
            <Box sx={{ alignSelf: 'start' }}>{quick}</Box>
          )}
        </Box>
      ) : (
        (schedule || inbox || quick) && (
          <Stack spacing={2} sx={{ flex: schedule || inbox ? 1 : undefined, minHeight: 0 }}>
            {grid.quickStrip && quick}
            {schedule || inbox ? <Box sx={fillSx}>{schedule || inbox}</Box> : quick}
          </Stack>
        )
      )}

      <AppointmentDetailsDialog
        appointmentUuid={detailUuid}
        onClose={() => setDetailUuid(null)}
        onReschedule={(row) => { setDetailUuid(null); setRescheduling(row); }}
        onStart={startVisit}
        onCancel={(row) => { setDetailUuid(null); setCancelling(row); }}
        onCancelRequest={(row) => { setDetailUuid(null); setDeclining(row); }}
      />
      {triaging && (
        <TriageDrawer appointment={triaging} onClose={() => setTriaging(null)} onSave={(message) => { setTriaging(null); showSuccess(message); }} onError={showError} />
      )}
      <RescheduleAppointmentDialog appointment={rescheduling} onClose={() => setRescheduling(null)} onError={showError} onSuccess={done(() => { setDetailUuid(rescheduling?.uuid ?? null); setRescheduling(null); })} />
      <CancelRescheduleRequestDialog appointment={declining} onClose={() => setDeclining(null)} onError={showError} onSuccess={done(() => setDeclining(null))} />
      <CancelAppointmentDialog appointment={cancelling} onClose={() => setCancelling(null)} onError={showError} onSuccess={done(() => setCancelling(null))} />
      {snackbar}
    </Box>
  );
}
