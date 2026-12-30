/**
 * Scheduled reports as a design: a report that runs on its own, for example every Tuesday, and is emailed to named
 * staff. No job runs behind it, so it shows only on the dummy data and is dropped from every build that uses the real
 * API. Reports are named by their id in `constants/report-catalogue.ts`.
 */
import dayjs from '../../../lib/dayjs';

/** Compared inline so a build on the real API drops the samples: no job there sends anything. */
export const HAS_REPORT_SCHEDULES = import.meta.env.VITE_USE_DUMMY_DATA === 'true';

export const REPEATS = ['Daily', 'Weekly', 'Monthly'] as const;
export type Repeat = (typeof REPEATS)[number];
export const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'] as const;
export type Weekday = (typeof WEEKDAYS)[number];
/** On the clinic's own clock. Early, so the report is there when the day starts. */
export const SEND_TIMES = ['06:00 AM', '07:00 AM', '08:00 AM', '12:00 PM', '05:00 PM'] as const;
/** What the report covers each time it runs. */
export const PERIODS = ['Previous day', 'Previous week', 'Month to date', 'Previous month'] as const;
export type Period = (typeof PERIODS)[number];
/** What a run covers unless the person changes it. */
export const PERIOD_OF: Record<Repeat, Period> = { Daily: 'Previous day', Weekly: 'Previous week', Monthly: 'Previous month' };

/** Who a report can be emailed to: users of the practice only, never an address typed in. */
export interface Recipient { id: string; name: string; role: string; email: string; /** Whether their role may open practice reports. */ mayView: boolean; /** No longer active: a run skips them and tells the administrator. */ inactive?: boolean }

export const SAMPLE_RECIPIENTS: Recipient[] = [
  { id: 'reed', name: 'Marcus Reed, MD', role: 'Provider', email: 'm.reed@gastroemr.example', mayView: true },
  { id: 'lane', name: 'Casey Lane', role: 'Billing manager', email: 'c.lane@gastroemr.example', mayView: true },
  { id: 'admin', name: 'Jordan Blake', role: 'Practice administrator', email: 'j.blake@gastroemr.example', mayView: true },
  { id: 'quinn', name: 'Taylor Quinn', role: 'Front desk', email: 't.quinn@gastroemr.example', mayView: false },
  { id: 'morgan', name: 'Riley Morgan', role: 'Billing specialist', email: 'r.morgan@gastroemr.example', mayView: true, inactive: true },
];

/** The "report" of a schedule that sends a set of reports for the previous day, every morning. */
export const SNAPSHOT = 'yesterday-snapshot';
export const SNAPSHOT_LABEL = 'Yesterday snapshot';

/** Billing and claim reports are pulled from the billing software. The sample has no connection to it yet. */
export const GLENWOOD_CONNECTED = false;
export const GLENWOOD_NOTE = 'Needs the Glenwood connection';

/** The filters a schedule saves for its report. Empty means all. */
export interface ScheduleFilters { provider?: string; location?: string }
export const FILTER_PROVIDERS = ['Marcus Reed, MD', 'Priya Nair, MD', 'Daniel Ortiz, DO'] as const;
export const FILTER_LOCATIONS = ['Main office', 'Endoscopy center'] as const;

/** A report the system cannot produce yet: the team give the criteria and it is created in the EMR. */
export interface ReportRequest { id: string; name: string; shows: string; neededBy: string; howOften: string; at: string; status: 'Requested' }
export const REQUEST_HOW_OFTEN = ['Every day', 'Every week', 'Every month', 'When asked for'] as const;
export const SAMPLE_REPORT_REQUESTS: ReportRequest[] = [
  { id: 'request-1', name: 'New patients by insurance plan', shows: 'New patients seen in the period, counted by insurance plan and by location.', neededBy: 'Practice administrator', howOften: 'Every month', at: dayjs().subtract(2, 'day').hour(10).minute(15).toISOString(), status: 'Requested' },
];

export interface ReportSchedule {
  id: string;
  /** The report's id in the catalogue, or `SNAPSHOT` for a set of reports. */
  report: string;
  /** `SNAPSHOT` only: the reports of the set. */
  reports?: string[];
  filters?: ScheduleFilters;
  repeat: Repeat;
  /** Weekly only. */
  weekday?: Weekday;
  time: string;
  period: Period;
  /** Recipient ids. */
  to: string[];
  paused?: boolean;
  /** The last run. `failed` says why nothing was sent. */
  last?: { at: string; rows?: number; failed?: string; /** Recipient ids left out because they are no longer active. */ skipped?: string[] };
}

/** The last time it ran. When today's run hour has not come yet, that is one `every` earlier, never a time still ahead. */
const lastRun = (daysAgo: number, hour: number, every: 'day' | 'week' | 'month') => {
  const at = dayjs().subtract(daysAgo, 'day').hour(hour).minute(0).second(0);
  return (at.isAfter(dayjs()) ? at.subtract(1, every) : at).toISOString();
};

export const SAMPLE_REPORT_SCHEDULES: ReportSchedule[] = [
  { id: 'yesterday', report: SNAPSHOT, reports: ['general', 'appointment-cancellation-report', 'posted-procedures'], repeat: 'Daily', time: '06:00 AM', period: 'Previous day', to: ['reed', 'admin'], last: { at: lastRun(0, 6, 'day'), rows: 23 } },
  { id: 'weekly-cancel', report: 'appointment-cancellation-report', repeat: 'Weekly', weekday: 'Tuesday', time: '07:00 AM', period: 'Previous week', filters: { provider: 'Marcus Reed, MD', location: 'Main office' }, to: ['reed', 'admin'], last: { at: lastRun(dayjs().day() >= 2 ? dayjs().day() - 2 : dayjs().day() + 5, 7, 'week'), rows: 11 } },
  { id: 'daily-posted', report: 'posted-procedures', repeat: 'Daily', time: '06:00 AM', period: 'Previous day', to: ['lane', 'morgan'], last: { at: lastRun(0, 6, 'day'), rows: 0, skipped: ['morgan'] } },
  { id: 'monthly-adr', report: 'ademona-detection-rate', repeat: 'Monthly', time: '08:00 AM', period: 'Previous month', to: ['reed'], last: { at: lastRun(dayjs().date() - 1, 8, 'month'), rows: 46 } },
  { id: 'weekly-payments', report: 'payment-analysis', repeat: 'Weekly', weekday: 'Monday', time: '07:00 AM', period: 'Previous week', to: ['lane', 'admin'], last: { at: lastRun(dayjs().day() >= 1 ? dayjs().day() - 1 : 6, 7, 'week'), failed: 'The email service did not answer. Tried 3 times.' } },
  { id: 'monthly-ar', report: 'end-of-year-ar', repeat: 'Monthly', time: '08:00 AM', period: 'Previous month', to: ['lane'], paused: true },
  { id: 'monthly-conversion', report: 'referral-conversion', repeat: 'Monthly', time: '08:00 AM', period: 'Previous month', to: ['admin'], last: { at: lastRun(dayjs().date() - 1, 8, 'month'), rows: 6 } },
  // Pulled from the billing software: saved, and runs once Glenwood is connected.
  { id: 'weekly-denials', report: 'glenwood-claim-denials', repeat: 'Weekly', weekday: 'Monday', time: '07:00 AM', period: 'Previous week', to: ['lane'] },
];
