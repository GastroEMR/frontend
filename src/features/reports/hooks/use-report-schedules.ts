import { useState } from 'react';
import dayjs from '../../../lib/dayjs';
import { REPORTS } from '../constants/report-catalogue';
import {
  HAS_REPORT_SCHEDULES, SAMPLE_RECIPIENTS, SAMPLE_REPORT_SCHEDULES, type Recipient, type ReportSchedule,
} from '../data/report-schedules-data';

export const RECIPIENTS: Recipient[] = HAS_REPORT_SCHEDULES ? SAMPLE_RECIPIENTS : [];
const SCHEDULES: ReportSchedule[] = HAS_REPORT_SCHEDULES ? SAMPLE_REPORT_SCHEDULES : [];

/**
 * The reports that can be scheduled: every report of the catalogue but this screen itself and a person's own time.
 * A report with a permission of its own (CAHPS) stays out too: a recipient is checked for practice reports only.
 */
export const schedulable = (reports: typeof REPORTS) =>
  reports.filter(({ id, permission }) => !['scheduled', 'time', 'time-exceptions'].includes(id) && permission === 'reports.view_reports');
export const SCHEDULABLE = schedulable(REPORTS);

export const reportLabel = (id: string) => REPORTS.find((entry) => entry.id === id)?.label ?? id;

/** When it runs, as "Every Tuesday at 07:00 AM". Monthly runs on the 1st. */
export const whenOf = ({ repeat, weekday, time }: Pick<ReportSchedule, 'repeat' | 'weekday' | 'time'>) =>
  `${{ Daily: 'Every day', Weekly: `Every ${weekday}`, Monthly: 'On the 1st of every month' }[repeat]} at ${time}`;

export const namesOf = (to: string[]) => RECIPIENTS.filter(({ id }) => to.includes(id)).map(({ name }) => name);

export type RunState = 'paused' | 'failed' | 'sent' | 'new';
export const runState = ({ paused, last }: ReportSchedule): RunState => (paused ? 'paused' : last?.failed ? 'failed' : last ? 'sent' : 'new');

/** The last run in words. A report with no rows is still sent, so silence never means "nothing ran". */
export function lastText({ last }: ReportSchedule): string {
  if (!last) return 'Not run yet';
  const at = dayjs(last.at).format('MM-DD-YYYY hh:mm A');
  if (last.failed) return `${at}: not sent. ${last.failed} The practice administrator was told.`;
  return `${at}: sent, ${last.rows ? `${last.rows} rows` : 'nothing to report'}`;
}

/** The email as each recipient gets it. It carries a link, never the figures: the report opens after sign-in. */
export const emailOf = (schedule: Pick<ReportSchedule, 'report' | 'period'>) => ({
  subject: `${reportLabel(schedule.report)}: ${schedule.period.toLowerCase()}`,
  body: `Your scheduled report is ready. Sign in to GastroEMR to open it: gastroemr.example/reports/${schedule.report}?period=${schedule.period.toLowerCase().replaceAll(' ', '_')}. This email holds no patient information.`,
});

/** The people picked who may not get a report, said as soon as they are picked. */
export function refusedText(to: string[], recipients = RECIPIENTS): string {
  const refused = recipients.filter(({ id, mayView }) => to.includes(id) && !mayView).map(({ name }) => name);
  return refused.length ? `${refused.join(', ')} may not open practice reports. Change their role first, or leave them out.` : '';
}

/** Why a schedule cannot be saved, or nothing. */
export function scheduleLock({ report, to }: Pick<ReportSchedule, 'report' | 'to'>, recipients = RECIPIENTS): string {
  if (!report) return 'Choose a report.';
  if (!to.length) return 'Choose at least one person.';
  return refusedText(to, recipients);
}

// Kept while the app is open, so opening another report and coming back does not undo anything. A refresh starts over.
let kept = SCHEDULES;

export function useReportSchedules() {
  const [schedules, setSchedules] = useState(kept);
  const set = (next: ReportSchedule[]) => { kept = next; setSchedules(next); };
  const change = (id: string, part: Partial<ReportSchedule>) => set(kept.map((row) => (row.id === id ? { ...row, ...part } : row)));
  return {
    schedules,
    /** Newest first, as on every list. */
    add: (schedule: Omit<ReportSchedule, 'id'>) => set([{ ...schedule, id: `new-${kept.length}-${dayjs().valueOf()}` }, ...kept]),
    pause: (id: string, paused: boolean) => change(id, { paused }),
    remove: (id: string) => set(kept.filter((row) => row.id !== id)),
    /** Runs it now, outside its timetable. The sample finds 7 rows. */
    sendNow: (id: string) => change(id, { last: { at: dayjs().toISOString(), rows: 7 } }),
  };
}
