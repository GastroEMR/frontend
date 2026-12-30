import { useState } from 'react';
import { Box, Typography } from '@mui/material';
import { ConfirmationPopUp, CustomButton, CustomDialog, CustomInput, CustomLabel, CustomMultiSelect, CustomSelect, CustomTextArea, DataTable, MaterialSymbol, type DataTableColumn } from '../../../components/common';
import dayjs from '../../../lib/dayjs';
import { useSnackbar } from '../../../hooks/use-snackbar';
import { palette } from '../../../theme/palette';
import { TonePill } from '../../referrals/components/referral-badges';
import {
  FILTER_LOCATIONS, FILTER_PROVIDERS, GLENWOOD_CONNECTED, GLENWOOD_NOTE, PERIOD_OF, PERIODS, REPEATS, REQUEST_HOW_OFTEN, SEND_TIMES, SNAPSHOT, SNAPSHOT_LABEL, WEEKDAYS,
  type Period, type Repeat, type ReportRequest, type ReportSchedule, type Weekday,
} from '../data/report-schedules-data';
import {
  RECIPIENTS, SCHEDULABLE, emailOf, filtersText, fromGlenwood, lastText, namesOf, needsGlenwood, refusedText, reportLabel, reportsOf, requestLock, runState, scheduleLock,
  useReportSchedules, whenOf, type RunState,
} from '../hooks/use-report-schedules';
import ReportHeaderActions from './report-header-actions';

const STATE: Record<RunState, Parameters<typeof TonePill>[0]> = {
  sent: { tone: 'success', label: 'On' },
  new: { tone: 'info', label: 'On, not run yet' },
  failed: { tone: 'critical', label: 'Last run failed' },
  blocked: { tone: 'warning', label: GLENWOOD_NOTE },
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
  const snapshot = draft.report === SNAPSHOT;
  const select = (name: keyof Draft, label: string, items: { value: string; label: string }[], set: (value: string) => void) => (
    <Box>
      <CustomLabel label={label} isRequired />
      <CustomSelect name={`schedule-${name}`} placeholder="Select" ariaLabel={label} value={String(draft[name] ?? '')} items={items} enableDeselect={false} searchable={false} onChange={(event) => set(String(event.target.value))} />
    </Box>
  );
  // A filter left empty means all. Saved with the schedule, and used on every run.
  const filter = (name: 'provider' | 'location', label: string, all: string, values: readonly string[]) => (
    <Box>
      <CustomLabel label={label} />
      <CustomSelect name={`schedule-${name}`} placeholder={all} ariaLabel={label} value={draft.filters?.[name] ?? ''} items={options(values)} searchable={false} onChange={(event) => setDraft({ ...draft, filters: { ...draft.filters, [name]: String(event.target.value) || undefined } })} />
    </Box>
  );
  const reportItems = [
    { value: SNAPSHOT, label: `${SNAPSHOT_LABEL} (a set of reports, every morning)` },
    ...SCHEDULABLE.map(({ id, label, source }) => ({ value: id, label: source ? `${label} · ${GLENWOOD_NOTE.toLowerCase()}` : label })),
  ];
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
          {select('report', 'Report', reportItems, (report) => setDraft(report === SNAPSHOT
            ? { ...draft, report, reports: [], repeat: 'Daily', period: 'Previous day', time: '06:00 AM' }
            : { ...draft, report, reports: undefined }))}
          {tried && !draft.report ? <Typography role="alert" sx={{ mt: 0.5, fontSize: 12, color: palette.negative['70'] }}>{lock}</Typography> : null}
        </Box>
        {snapshot ? (
          <Box>
            <CustomLabel label="Reports in the Snapshot" isRequired />
            <CustomMultiSelect
              placeholder="Select" options={SCHEDULABLE.map(({ id, label }) => ({ key: id, value: label }))} value={draft.reports ?? []}
              hasError={tried && !draft.reports?.length} errorMessage={tried && !draft.reports?.length ? lock : undefined} onChange={(reports) => setDraft({ ...draft, reports })}
            />
            <Typography sx={{ ...quietSx, mt: 0.5 }}>One email every morning, with a secure link to each report for the previous day.</Typography>
          </Box>
        ) : null}
        {needsGlenwood(draft) ? (
          <Typography role="status" sx={{ fontSize: 13, color: palette.warning['70'] }}>
            {GLENWOOD_NOTE}. Billing and claim reports are pulled from the billing software, Glenwood, and it is not connected yet. The schedule is saved and runs once it is.
          </Typography>
        ) : null}
        <Box sx={fieldsSx}>
          {snapshot ? null : select('repeat', 'Repeats', options(REPEATS), (repeat) => setDraft({ ...draft, repeat: repeat as Repeat, period: PERIOD_OF[repeat as Repeat] }))}
          {!snapshot && draft.repeat === 'Weekly' ? select('weekday', 'Day', options(WEEKDAYS), (weekday) => setDraft({ ...draft, weekday: weekday as Weekday })) : null}
          {select('time', 'Time', options(SEND_TIMES), (time) => setDraft({ ...draft, time }))}
          {snapshot ? null : select('period', 'Covers', options(PERIODS), (period) => setDraft({ ...draft, period: period as Period }))}
          {filter('provider', 'Provider', 'All providers', FILTER_PROVIDERS)}
          {filter('location', 'Location', 'All locations', FILTER_LOCATIONS)}
        </Box>
        <Box>
          <CustomLabel label="Email To" isRequired />
          <CustomMultiSelect
            placeholder="Select" options={RECIPIENTS.filter(({ inactive }) => !inactive).map(({ id, name, role }) => ({ key: id, value: `${name} · ${role}` }))} value={draft.to}
            hasError={Boolean(toError)} errorMessage={toError || undefined} onChange={(to) => setDraft({ ...draft, to })}
          />
          <Typography sx={{ ...quietSx, mt: 0.5 }}>Users of the practice only, at the email on their account. No address can be typed in. A person who is no longer active is not sent the report, and the administrator is told.</Typography>
        </Box>
        {email ? (
          <Box sx={{ p: 1.5, borderRadius: '6px', backgroundColor: palette.neutral['05'], fontSize: 14, color: palette.neutral['80'] }}>
            <strong>{email.subject}</strong>
            <Box sx={{ mt: 0.5 }}>{email.body}</Box>
          </Box>
        ) : null}
        <Typography sx={quietSx}>{whenOf(draft)} Central, the clinic&apos;s clock. Previous week is Monday to Sunday. The email carries a secure link, not the figures. A run with no activity is still sent, and says &quot;No activity for this period&quot;.</Typography>
      </Box>
    </CustomDialog>
  );
}

type Asked = Pick<ReportRequest, 'name' | 'shows' | 'neededBy' | 'howOften'>;

/** The form for a report the system cannot produce yet: the team give the criteria, and it is created in the EMR. */
function RequestReport({ onSave, onClose }: { onSave: (draft: Asked) => void; onClose: () => void }) {
  const [draft, setDraft] = useState<Asked>({ name: '', shows: '', neededBy: '', howOften: 'Every week' });
  const [tried, setTried] = useState(false);
  const lock = requestLock(draft);
  return (
    <CustomDialog
      open title="Request a Report" width={{ xs: '92vw', sm: 560 }} onClose={onClose}
      actions={(
        <>
          <CustomButton variant="outline" onClick={onClose}>Cancel</CustomButton>
          <CustomButton onClick={() => { setTried(true); if (!lock) onSave(draft); }}>Send request</CustomButton>
        </>
      )}
    >
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, p: 2 }}>
        <Typography sx={quietSx}>For a report the system cannot produce yet. Give the criteria, and the report is created in the EMR. It can then be scheduled like any other.</Typography>
        <Box>
          <CustomLabel label="Report Name" isRequired />
          <CustomInput name="request-name" placeholder="Enter report name" value={draft.name} maxLength={80} hasError={tried && !draft.name.trim()} onChange={(event) => setDraft({ ...draft, name: event.target.value })} />
        </Box>
        <Box>
          <CustomLabel label="What It Should Show" isRequired />
          <CustomTextArea name="request-shows" placeholder="The rows, the columns and the filters you need" ariaLabel="What it should show" value={draft.shows} minRow={3} maxLength={500} hasError={tried && !draft.shows.trim()} onChange={(event) => setDraft({ ...draft, shows: event.target.value })} />
        </Box>
        <Box sx={fieldsSx}>
          <Box>
            <CustomLabel label="Who Needs It" isRequired />
            <CustomInput name="request-needed-by" placeholder="A person or a role" value={draft.neededBy} maxLength={80} hasError={tried && !draft.neededBy.trim()} onChange={(event) => setDraft({ ...draft, neededBy: event.target.value })} />
          </Box>
          <Box>
            <CustomLabel label="How Often" isRequired />
            <CustomSelect name="request-how-often" placeholder="Select" ariaLabel="How often" value={draft.howOften} items={options(REQUEST_HOW_OFTEN)} enableDeselect={false} searchable={false} onChange={(event) => setDraft({ ...draft, howOften: String(event.target.value) })} />
          </Box>
        </Box>
        {tried && lock ? <Typography role="alert" sx={{ fontSize: 12, color: palette.negative['70'] }}>{lock}</Typography> : null}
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
  const [asking, setAsking] = useState(false);
  const [removing, setRemoving] = useState<ReportSchedule>();

  const columns: DataTableColumn<ReportSchedule>[] = [
    {
      id: 'report', label: 'Report', width: '26%',
      render: (row) => (
        <>
          {reportLabel(row.report)}
          {row.report === SNAPSHOT ? <Box sx={{ ...quietSx, whiteSpace: 'normal' }}>{reportsOf(row).map(reportLabel).join(', ')}</Box> : null}
          <Box sx={quietSx}>Data: {reportsOf(row).some((id) => fromGlenwood(id)) ? 'Billing software (Glenwood)' : 'EMR'}</Box>
          <Box sx={{ mt: 0.5 }}><TonePill {...STATE[runState(row)]} /></Box>
        </>
      ),
    },
    { id: 'when', label: 'Runs', width: '22%', render: (row) => <>{whenOf(row)}<Box sx={quietSx}>Covers: {row.period.toLowerCase()}</Box><Box sx={quietSx}>Filters: {filtersText(row.filters) || 'none'}</Box></> },
    { id: 'to', label: 'Email To', width: '20%', render: (row) => namesOf(row.to).join(', ') },
    { id: 'last', label: 'Last Run', width: '32%', render: (row) => <Box sx={{ whiteSpace: 'normal', ...(row.last?.failed ? { color: palette.negative['70'] } : undefined) }}>{lastText(row)}</Box> },
    {
      id: 'actions', label: 'Actions', width: 230,
      render: (row) => (
        <Box sx={{ display: 'flex', gap: 0.75 }}>
          <CustomButton variant="outline" size="sm" disabled={row.paused || needsGlenwood(row)} onClick={() => { run.sendNow(row.id); showSuccess(`${reportLabel(row.report)} sent to ${namesOf(row.to).join(', ')}.`); }}>Send now</CustomButton>
          <CustomButton variant="outline" size="sm" onClick={() => { run.pause(row.id, !row.paused); showSuccess(row.paused ? 'Schedule resumed.' : 'Schedule paused.'); }}>{row.paused ? 'Resume' : 'Pause'}</CustomButton>
          <CustomButton variant="outline" size="sm" onClick={() => setRemoving(row)}>Delete</CustomButton>
        </Box>
      ),
    },
  ];

  const requestColumns: DataTableColumn<ReportRequest>[] = [
    { id: 'name', label: 'Report', width: '24%', render: (row) => <>{row.name}<Box sx={{ mt: 0.5 }}><TonePill tone="info" label={row.status} /></Box></> },
    { id: 'shows', label: 'What It Should Show', width: '36%', render: (row) => <Box sx={{ whiteSpace: 'normal' }}>{row.shows}</Box> },
    { id: 'neededBy', label: 'Who Needs It', width: '16%', render: (row) => row.neededBy },
    { id: 'howOften', label: 'How Often', width: '12%', render: (row) => row.howOften },
    { id: 'at', label: 'Requested', width: '12%', render: (row) => dayjs(row.at).format('MM-DD-YYYY') },
  ];

  return (
    <>
      <ReportHeaderActions>
        <TonePill tone="neutral" label="Simulated" />
        <CustomButton variant="outline" size="md" onClick={() => setAsking(true)}>Request a Report</CustomButton>
        <CustomButton size="md" icon={<MaterialSymbol name="add" size={18} />} onClick={() => setAdding(true)}>Schedule a Report</CustomButton>
      </ReportHeaderActions>
      <Typography sx={{ ...quietSx, mb: 1.5 }}>
        A scheduled report runs on its own and is emailed to the people named. The email holds a secure link, never patient information: the report opens after sign-in, with that person&apos;s own permissions. Times are Central, the clinic&apos;s clock. A failed run is tried 3 times, then shown here and opens a task for the administrator. A copy of every run is kept in the report history.
      </Typography>
      <Typography sx={{ ...quietSx, mb: 1.5 }}>
        Data comes from the EMR, or from the billing software, Glenwood, for billing and claim reports. Glenwood: <strong>{GLENWOOD_CONNECTED ? 'connected' : 'not connected'}</strong>.
      </Typography>
      <DataTable columns={columns} rows={run.schedules} getRowKey={(row) => row.id} ariaLabel="Scheduled reports" minWidth={900} />
      <Typography component="h2" sx={{ mt: 3, mb: 0.5, fontSize: 15, fontWeight: 600, color: palette.neutral['80'] }}>Requested reports</Typography>
      <Typography sx={{ ...quietSx, mb: 1.5 }}>Reports the system cannot produce yet. The team give the criteria, and the report is created in the EMR.</Typography>
      <DataTable columns={requestColumns} rows={run.requests} getRowKey={(row) => row.id} ariaLabel="Requested reports" minWidth={900} />
      {asking ? <RequestReport onClose={() => setAsking(false)} onSave={(draft) => { run.request(draft); setAsking(false); showSuccess('Report requested successfully.'); }} /> : null}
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
