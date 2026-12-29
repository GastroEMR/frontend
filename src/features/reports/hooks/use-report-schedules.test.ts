import { describe, expect, it } from 'vitest';
import { REPORTS } from '../constants/report-catalogue';
import { SAMPLE_RECIPIENTS, SAMPLE_REPORT_SCHEDULES } from '../data/report-schedules-data';
import dayjs from '../../../lib/dayjs';
import { SCHEDULABLE, emailOf, lastText, runState, schedulable, scheduleLock, whenOf } from './use-report-schedules';

const schedule = (id: string) => SAMPLE_REPORT_SCHEDULES.find((row) => row.id === id)!;

describe('scheduled reports design', () => {
  it('says when a schedule runs', () => {
    expect(whenOf(schedule('weekly-cancel'))).toBe('Every Tuesday at 07:00 AM');
    expect(whenOf(schedule('daily-posted'))).toBe('Every day at 06:00 AM');
    expect(whenOf(schedule('monthly-adr'))).toBe('On the 1st of every month at 08:00 AM');
  });

  it('shows a failed run, a paused schedule and an empty report apart', () => {
    expect(runState(schedule('weekly-payments'))).toBe('failed');
    expect(lastText(schedule('weekly-payments'))).toContain('not sent');
    expect(runState(schedule('monthly-ar'))).toBe('paused');
    expect(lastText(schedule('daily-posted'))).toContain('nothing to report');
  });

  it('emails a link and no figures', () => {
    const { body } = emailOf(schedule('weekly-cancel'));
    expect(body).toContain('/reports/appointment-cancellation-report');
    expect(body).toContain('no patient information');
  });

  it('schedules only reports of the catalogue, never this screen itself', () => {
    const ids = SCHEDULABLE.map(({ id }) => id);
    SAMPLE_REPORT_SCHEDULES.forEach(({ report }) => expect(ids).toContain(report));
    const offered = schedulable([...REPORTS, { id: 'scheduled', label: 'Scheduled Reports', permission: 'reports.view_reports' }]).map(({ id }) => id);
    ['scheduled', 'time', 'time-exceptions', 'cahps-report'].forEach((id) => expect(offered).not.toContain(id));
  });

  it('refuses a schedule with no report, no person, or a person who may not open reports', () => {
    expect(scheduleLock({ report: '', to: ['reed'] }, SAMPLE_RECIPIENTS)).toBe('Choose a report.');
    expect(scheduleLock({ report: 'payment-analysis', to: [] }, SAMPLE_RECIPIENTS)).toBe('Choose at least one person.');
    expect(scheduleLock({ report: 'payment-analysis', to: ['reed', 'quinn'] }, SAMPLE_RECIPIENTS)).toContain('Taylor Quinn may not open');
    expect(scheduleLock({ report: 'payment-analysis', to: ['reed'] }, SAMPLE_RECIPIENTS)).toBe('');
  });

  it('never shows a last run that is still ahead, and covers the previous month on the 1st', () => {
    SAMPLE_REPORT_SCHEDULES.forEach(({ last, repeat, period }) => {
      if (last) expect(dayjs(last.at).isAfter(dayjs())).toBe(false);
      if (repeat === 'Monthly') expect(period).toBe('Previous month');
    });
  });
});
