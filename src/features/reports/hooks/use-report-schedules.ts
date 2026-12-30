import { useState } from 'react';
import dayjs from '../../../lib/dayjs';
import { REPORTS } from '../constants/report-catalogue';
import {
  GLENWOOD_CONNECTED, HAS_REPORT_SCHEDULES, SAMPLE_RECIPIENTS, SAMPLE_REPORT_REQUESTS, SAMPLE_REPORT_SCHEDULES, SNAPSHOT, SNAPSHOT_LABEL,
  type Recipient, type ReportRequest, type ReportSchedule, type ScheduleFilters,
} from '../data/report-schedules-data';

export const RECIPIENTS: Recipient[] = HAS_REPORT_SCHEDULES ? SAMPLE_RECIPIENTS : [];
const SCHEDULES: ReportSchedule[] = HAS_REPORT_SCHEDULES ? SAMPLE_REPORT_SCHEDULES : [];
const REQUESTS: ReportRequest[] = HAS_REPORT_SCHEDULES ? SAMPLE_REPORT_REQUESTS : [];

/**
 * The reports that can be scheduled: every report of the catalogue but this screen itself and a person's own time.
 * A report with a permission of its own (CAHPS) stays out too: a recipient is checked for practice reports only.
 */
export const schedulable = (reports: typeof REPORTS) =>
  reports.filter(({ id, permission }) => !['scheduled', 'time', 'time-exceptions'].includes(id) && permission === 'reports.view_reports');
export const SCHEDULABLE = schedulable(REPORTS);

export const reportLabel = (id: string) => (id === SNAPSHOT ? SNAPSHOT_LABEL : REPORTS.find((entry) => entry.id === id)?.label ?? id);

/** The reports a schedule runs: one, or the set of a yesterday snapshot. */
export const reportsOf = ({ report, reports }: Pick<ReportSchedule, 'report' | 'reports'>) => (report === SNAPSHOT ? reports ?? [] : report ? [report] : []);

/** Whether a report is pulled from the billing software (Glenwood), not run on the EMR's own data. */
export const fromGlenwood = (id: string, reports = REPORTS) => reports.find((entry) => entry.id === id)?.source === 'glenwood';

/** Whether a schedule cannot run yet: one of its reports needs the Glenwood connection and there is none. */
export const needsGlenwood = (schedule: Pick<ReportSchedule, 'report' | 'reports'>, connected = GLENWOOD_CONNECTED, reports = REPORTS) =>
  !connected && reportsOf(schedule).some((id) => fromGlenwood(id, reports));

/** The saved filters in words, or nothing when the report runs for all providers and locations. */
export const filtersText = ({ provider, location }: ScheduleFilters = {}) => [provider, location].filter(Boolean).join(' · ');

/** When it runs, as "Every Tuesday at 07:00 AM". Monthly runs on the 1st. */
export const whenOf = ({ repeat, weekday, time }: Pick<ReportSchedule, 'repeat' | 'weekday' | 'time'>) =>
  `${{ Daily: 'Every day', Weekly: `Every ${weekday}`, Monthly: 'On the 1st of every month' }[repeat]} at ${time}`;

export const namesOf = (to: string[], recipients = RECIPIENTS) => recipients.filter(({ id }) => to.includes(id)).map(({ name }) => name);

export type RunState = 'paused' | 'blocked' | 'failed' | 'sent' | 'new';
export const runState = (schedule: ReportSchedule, reports = REPORTS): RunState => {
  const { paused, last } = schedule;
  if (paused) return 'paused';
  if (needsGlenwood(schedule, GLENWOOD_CONNECTED, reports)) return 'blocked';
  return last?.failed ? 'failed' : last ? 'sent' : 'new';
};

/** The people picked who are no longer active. A run does not send to them, and tells the administrator. */
export const skippedOf = (to: string[], recipients = RECIPIENTS) => recipients.filter(({ id, inactive }) => inactive && to.includes(id)).map(({ id }) => id);

/** The last run in words. A report with no rows is still sent, so silence never means "nothing ran". */
export function lastText({ last }: ReportSchedule, recipients = RECIPIENTS): string {
  if (!last) return 'Not run yet';
  const at = dayjs(last.at).format('MM-DD-YYYY hh:mm A');
  if (last.failed) return `${at}: not sent. ${last.failed} A task was opened for the administrator.`;
  const skipped = namesOf(last.skipped ?? [], recipients);
  return `${at}: sent, ${last.rows ? `${last.rows} rows` : 'no activity'}${skipped.length ? `. Not sent to ${skipped.join(', ')}: no longer active. The administrator was told` : ''}`;
}

/** The email as each recipient gets it. It carries a secure link, never the figures: the report opens after sign-in. A snapshot has a link per report. */
export const emailOf = (schedule: Pick<ReportSchedule, 'report' | 'reports' | 'period'>) => {
  const links = reportsOf(schedule).map((id) => `gastroemr.example/reports/${id}?period=${schedule.period.toLowerCase().replaceAll(' ', '_')}`);
  return {
    subject: `${reportLabel(schedule.report)}: ${schedule.period.toLowerCase()}`,
    body: `Your scheduled ${links.length > 1 ? 'reports are' : 'report is'} ready. Open ${links.length > 1 ? 'each with its' : 'it with this'} secure link, after sign-in to GastroEMR: ${links.join(', ')}. This email holds no patient information.`,
  };
};

/** The people picked who may not get a report, said as soon as they are picked. */
export function refusedText(to: string[], recipients = RECIPIENTS): string {
  const refused = recipients.filter(({ id, mayView }) => to.includes(id) && !mayView).map(({ name }) => name);
  return refused.length ? `${refused.join(', ')} may not open practice reports. Change their role first, or leave them out.` : '';
}

/** Why a schedule cannot be saved, or nothing. */
export function scheduleLock({ report, reports, to }: Pick<ReportSchedule, 'report' | 'reports' | 'to'>, recipients = RECIPIENTS): string {
  if (!report) return 'Choose a report.';
  if (report === SNAPSHOT && !reports?.length) return 'Choose the reports of the snapshot.';
  if (!to.length) return 'Choose at least one person.';
  return refusedText(to, recipients);
}

/** Why a report request cannot be sent, or nothing. */
export function requestLock({ name, shows, neededBy }: Pick<ReportRequest, 'name' | 'shows' | 'neededBy'>): string {
  if (!name.trim()) return 'Give the report a name.';
  if (!shows.trim()) return 'Say what the report should show.';
  return neededBy.trim() ? '' : 'Say who needs the report.';
}

// Kept while the app is open, so opening another report and coming back does not undo anything. A refresh starts over.
let kept = SCHEDULES;
let asked = REQUESTS;

export function useReportSchedules() {
  const [schedules, setSchedules] = useState(kept);
  const [requests, setRequests] = useState(asked);
  const set = (next: ReportSchedule[]) => { kept = next; setSchedules(next); };
  const change = (id: string, part: Partial<ReportSchedule>) => set(kept.map((row) => (row.id === id ? { ...row, ...part } : row)));
  return {
    schedules,
    requests,
    /** Newest first. The request waits as "Requested" until the report is created in the EMR. */
    request: (draft: Pick<ReportRequest, 'name' | 'shows' | 'neededBy' | 'howOften'>) => {
      asked = [{ ...draft, id: `request-${asked.length}-${dayjs().valueOf()}`, at: dayjs().toISOString(), status: 'Requested' }, ...asked];
      setRequests(asked);
    },
    /** Newest first, as on every list. */
    add: (schedule: Omit<ReportSchedule, 'id'>) => set([{ ...schedule, id: `new-${kept.length}-${dayjs().valueOf()}` }, ...kept]),
    pause: (id: string, paused: boolean) => change(id, { paused }),
    remove: (id: string) => set(kept.filter((row) => row.id !== id)),
    /** Runs it now, outside its timetable. The sample finds 7 rows. */
    sendNow: (id: string) => change(id, { last: { at: dayjs().toISOString(), rows: 7, skipped: skippedOf(kept.find((row) => row.id === id)?.to ?? []) } }),
  };
}
