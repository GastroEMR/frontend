import { useState } from 'react';
import { Box, Typography } from '@mui/material';
import { ConfirmationPopUp, CustomButton, CustomDialog, CustomLabel, CustomMultiSelect, CustomSelect, DataTable, MaterialSymbol, type DataTableColumn } from '../../../components/common';
import { useSnackbar } from '../../../hooks/use-snackbar';
import { palette } from '../../../theme/palette';
import { TonePill } from '../../referrals/components/referral-badges';
import { PERIOD_OF, PERIODS, REPEATS, SEND_TIMES, WEEKDAYS, type Period, type Repeat, type ReportSchedule, type Weekday } from '../data/report-schedules-data';
import {
  RECIPIENTS, SCHEDULABLE, emailOf, lastText, namesOf, refusedText, reportLabel, runState, scheduleLock, useReportSchedules, whenOf, type RunState,
} from '../hooks/use-report-schedules';
import ReportHeaderActions from './report-header-actions';

const STATE: Record<RunState, Parameters<typeof TonePill>[0]> = {
  sent: { tone: 'success', label: 'On' },
  new: { tone: 'info', label: 'On, not run yet' },
  failed: { tone: 'critical', label: 'Last run failed' },
  paused: { tone: 'neutral', label: 'Paused' },
};

const options = (values: readonly string[]) => values.map((value) => ({ value, label: value }));
const quietSx = { fontSize: 13, color: palette.neutral['60'] };
const fieldsSx = { display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 2 };

type Draft = Omit<ReportSchedule, 'id' | 'last' | 'paused'>;
const EMPTY: Draft = { report: '', repeat: 'Weekly', weekday: 'Tuesday', time: '07:00 AM', period: 'Previous week', to: [] };

/** The form for a new schedule. The email it will send is shown before it is saved. */
function NewSchedule({ onSave, onClose }: { onSave: (draft: Draft) => void; onClose: () => void }) {
  const [draft, setDraft] = useState(EMPTY);
  const [tried, setTried] = useState(false);
  const lock = scheduleLock(draft);
  // A person who may not get reports is named at once. The empty fields are named after a first Save.
  const refused = refusedText(draft.to);
  const toError = refused || (tried && draft.report && !draft.to.length ? lock : '');
  const email = draft.report ? emailOf(draft) : undefined;
  const select = (name: keyof Draft, label: string, items: { value: string; label: string }[], set: (value: string) => void) => (
    <Box>
      <CustomLabel label={label} isRequired />
      <CustomSelect name={`schedule-${name}`} placeholder="Select" ariaLabel={label} value={String(draft[name] ?? '')} items={items} enableDeselect={false} searchable={false} onChange={(event) => set(String(event.target.value))} />
    </Box>
  );
  return (
    <CustomDialog
      open title="Schedule a Report" width={{ xs: '92vw', sm: 620 }} onClose={onClose}
      actions={(
        <>
          <CustomButton variant="outline" onClick={onClose}>Cancel</CustomButton>
          <CustomButton onClick={() => { setTried(true); if (!lock) onSave({ ...draft, weekday: draft.repeat === 'Weekly' ? draft.weekday : undefined }); }}>Save</CustomButton>
        </>
      )}
    >
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, p: 2 }}>
        <Box>
          {select('report', 'Report', SCHEDULABLE.map(({ id, label }) => ({ value: id, label })), (report) => setDraft({ ...draft, report }))}
          {tried && !draft.report ? <Typography role="alert" sx={{ mt: 0.5, fontSize: 12, color: palette.negative['70'] }}>{lock}</Typography> : null}
        </Box>
        <Box sx={fieldsSx}>
          {select('repeat', 'Repeats', options(REPEATS), (repeat) => setDraft({ ...draft, repeat: repeat as Repeat, period: PERIOD_OF[repeat as Repeat] }))}
          {draft.repeat === 'Weekly' ? select('weekday', 'Day', options(WEEKDAYS), (weekday) => setDraft({ ...draft, weekday: weekday as Weekday })) : null}
          {select('time', 'Time', options(SEND_TIMES), (time) => setDraft({ ...draft, time }))}
          {select('period', 'Covers', options(PERIODS), (period) => setDraft({ ...draft, period: period as Period }))}
        </Box>
        <Box>
          <CustomLabel label="Email To" isRequired />
          <CustomMultiSelect
            placeholder="Select" options={RECIPIENTS.map(({ id, name, role }) => ({ key: id, value: `${name} · ${role}` }))} value={draft.to}
            hasError={Boolean(toError)} errorMessage={toError || undefined} onChange={(to) => setDraft({ ...draft, to })}
          />
          <Typography sx={{ ...quietSx, mt: 0.5 }}>Users of the practice only, at the email on their account. No address can be typed in.</Typography>
        </Box>
        {email ? (
          <Box sx={{ p: 1.5, borderRadius: '6px', backgroundColor: palette.neutral['05'], fontSize: 14, color: palette.neutral['80'] }}>
            <strong>{email.subject}</strong>
            <Box sx={{ mt: 0.5 }}>{email.body}</Box>
          </Box>
        ) : null}
        <Typography sx={quietSx}>{whenOf(draft)} Central, the clinic&apos;s clock. Previous week is Monday to Sunday. The email carries a link, not the figures. A run with nothing to report is still sent, and says &quot;Nothing to report for this period&quot;.</Typography>
      </Box>
    </CustomDialog>
  );
}

/**
 * Reports that run on their own and are emailed to named staff. A design on sample schedules
 * (`data/report-schedules-data.ts`), on the dummy data only: nothing runs and no email is sent.
 */
export default function ScheduledReports() {
  const run = useReportSchedules();
  const { showSuccess, snackbar } = useSnackbar();
  const [adding, setAdding] = useState(false);
  const [removing, setRemoving] = useState<ReportSchedule>();

  const columns: DataTableColumn<ReportSchedule>[] = [
    { id: 'report', label: 'Report', width: '26%', render: (row) => <>{reportLabel(row.report)}<Box sx={{ mt: 0.5 }}><TonePill {...STATE[runState(row)]} /></Box></> },
    { id: 'when', label: 'Runs', width: '22%', render: (row) => <>{whenOf(row)}<Box sx={quietSx}>Covers: {row.period.toLowerCase()}</Box></> },
    { id: 'to', label: 'Email To', width: '20%', render: (row) => namesOf(row.to).join(', ') },
    { id: 'last', label: 'Last Run', width: '32%', render: (row) => <Box sx={row.last?.failed ? { color: palette.negative['70'] } : undefined}>{lastText(row)}</Box> },
    {
      id: 'actions', label: 'Actions', width: 230,
      render: (row) => (
        <Box sx={{ display: 'flex', gap: 0.75 }}>
          <CustomButton variant="outline" size="sm" disabled={row.paused} onClick={() => { run.sendNow(row.id); showSuccess(`${reportLabel(row.report)} sent to ${namesOf(row.to).join(', ')}.`); }}>Send now</CustomButton>
          <CustomButton variant="outline" size="sm" onClick={() => { run.pause(row.id, !row.paused); showSuccess(row.paused ? 'Schedule resumed.' : 'Schedule paused.'); }}>{row.paused ? 'Resume' : 'Pause'}</CustomButton>
          <CustomButton variant="outline" size="sm" onClick={() => setRemoving(row)}>Delete</CustomButton>
        </Box>
      ),
    },
  ];

  return (
    <>
      <ReportHeaderActions>
        <TonePill tone="neutral" label="Simulated" />
        <CustomButton size="md" icon={<MaterialSymbol name="add" size={18} />} onClick={() => setAdding(true)}>Schedule a Report</CustomButton>
      </ReportHeaderActions>
      <Typography sx={{ ...quietSx, mb: 1.5 }}>
        A scheduled report runs on its own and is emailed to the people named. The email holds a link, never patient information: the report opens after sign-in, with that person&apos;s own permissions. Times are Central, the clinic&apos;s clock. A failed run is tried 3 times, then shown here and the practice administrator is told.
      </Typography>
      <DataTable columns={columns} rows={run.schedules} getRowKey={(row) => row.id} ariaLabel="Scheduled reports" minWidth={900} />
      {adding ? <NewSchedule onClose={() => setAdding(false)} onSave={(draft) => { run.add(draft); setAdding(false); showSuccess('Report scheduled successfully.'); }} /> : null}
      <ConfirmationPopUp
        open={Boolean(removing)} onClose={() => setRemoving(undefined)} title="Delete schedule?" confirmLabel="Delete"
        message={removing ? `${reportLabel(removing.report)} will no longer be emailed. The report itself stays.` : ''}
        onConfirm={() => { if (removing) run.remove(removing.id); setRemoving(undefined); showSuccess('Schedule deleted successfully.'); }}
      />
      {snackbar}
    </>
  );
}
