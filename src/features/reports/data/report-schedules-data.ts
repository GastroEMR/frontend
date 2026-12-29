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
export interface Recipient { id: string; name: string; role: string; email: string; /** Whether their role may open practice reports. */ mayView: boolean }

export const SAMPLE_RECIPIENTS: Recipient[] = [
  { id: 'reed', name: 'Marcus Reed, MD', role: 'Provider', email: 'm.reed@gastroemr.example', mayView: true },
  { id: 'lane', name: 'Casey Lane', role: 'Billing manager', email: 'c.lane@gastroemr.example', mayView: true },
  { id: 'admin', name: 'Jordan Blake', role: 'Practice administrator', email: 'j.blake@gastroemr.example', mayView: true },
  { id: 'quinn', name: 'Taylor Quinn', role: 'Front desk', email: 't.quinn@gastroemr.example', mayView: false },
];

export interface ReportSchedule {
  id: string;
  /** The report's id in the catalogue. */
  report: string;
  repeat: Repeat;
  /** Weekly only. */
  weekday?: Weekday;
  time: string;
  period: Period;
  /** Recipient ids. */
  to: string[];
  paused?: boolean;
  /** The last run. `failed` says why nothing was sent. */
  last?: { at: string; rows?: number; failed?: string };
}

/** The last time it ran. When today's run hour has not come yet, that is one `every` earlier, never a time still ahead. */
const lastRun = (daysAgo: number, hour: number, every: 'day' | 'week' | 'month') => {
  const at = dayjs().subtract(daysAgo, 'day').hour(hour).minute(0).second(0);
  return (at.isAfter(dayjs()) ? at.subtract(1, every) : at).toISOString();
};

export const SAMPLE_REPORT_SCHEDULES: ReportSchedule[] = [
  { id: 'weekly-cancel', report: 'appointment-cancellation-report', repeat: 'Weekly', weekday: 'Tuesday', time: '07:00 AM', period: 'Previous week', to: ['reed', 'admin'], last: { at: lastRun(dayjs().day() >= 2 ? dayjs().day() - 2 : dayjs().day() + 5, 7, 'week'), rows: 11 } },
  { id: 'daily-posted', report: 'posted-procedures', repeat: 'Daily', time: '06:00 AM', period: 'Previous day', to: ['lane'], last: { at: lastRun(0, 6, 'day'), rows: 0 } },
  { id: 'monthly-adr', report: 'ademona-detection-rate', repeat: 'Monthly', time: '08:00 AM', period: 'Previous month', to: ['reed'], last: { at: lastRun(dayjs().date() - 1, 8, 'month'), rows: 46 } },
  { id: 'weekly-payments', report: 'payment-analysis', repeat: 'Weekly', weekday: 'Monday', time: '07:00 AM', period: 'Previous week', to: ['lane', 'admin'], last: { at: lastRun(dayjs().day() >= 1 ? dayjs().day() - 1 : 6, 7, 'week'), failed: 'The email service did not answer. Tried 3 times.' } },
  { id: 'monthly-ar', report: 'end-of-year-ar', repeat: 'Monthly', time: '08:00 AM', period: 'Previous month', to: ['lane'], paused: true },
];
