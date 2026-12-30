import { describe, expect, it } from 'vitest';
import { DESIGN_REPORTS, REPORTS } from '../constants/report-catalogue';
import { SAMPLE_RECIPIENTS, SAMPLE_REPORT_REQUESTS, SAMPLE_REPORT_SCHEDULES, SNAPSHOT } from '../data/report-schedules-data';
import { SAMPLE_CONVERSION, conversionOf, conversionTotal } from '../data/referral-conversion-data';
import dayjs from '../../../lib/dayjs';
import {
  SCHEDULABLE, emailOf, filtersText, fromGlenwood, lastText, needsGlenwood, reportLabel, reportsOf, requestLock, runState, schedulable, scheduleLock, skippedOf, whenOf,
} from './use-report-schedules';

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
    expect(lastText(schedule('daily-posted'))).toContain('no activity');
    expect(lastText(schedule('weekly-payments'))).toContain('A task was opened for the administrator');
  });

  it('emails a link and no figures', () => {
    const { body } = emailOf(schedule('weekly-cancel'));
    expect(body).toContain('/reports/appointment-cancellation-report');
    expect(body).toContain('secure link');
    expect(body).toContain('no patient information');
  });

  it('sends a yesterday snapshot as a set of reports for the previous day, every morning', () => {
    const snapshot = schedule('yesterday');
    expect(reportLabel(snapshot.report)).toBe('Yesterday snapshot');
    expect(snapshot).toMatchObject({ repeat: 'Daily', period: 'Previous day' });
    expect(reportsOf(snapshot).length).toBeGreaterThan(1);
    reportsOf(snapshot).forEach((id) => expect(emailOf(snapshot).body).toContain(`/reports/${id}?period=previous_day`));
    expect(scheduleLock({ report: SNAPSHOT, reports: [], to: ['reed'] }, SAMPLE_RECIPIENTS)).toBe('Choose the reports of the snapshot.');
    expect(scheduleLock({ report: SNAPSHOT, reports: ['general'], to: ['reed'] }, SAMPLE_RECIPIENTS)).toBe('');
  });

  it('holds a billing report until Glenwood is connected, and runs an EMR report at once', () => {
    expect(schedulable(DESIGN_REPORTS).filter(({ source }) => source === 'glenwood').length).toBeGreaterThanOrEqual(2);
    expect(fromGlenwood('glenwood-claim-denials', DESIGN_REPORTS)).toBe(true);
    expect(fromGlenwood('referral-conversion', DESIGN_REPORTS)).toBe(false);
    expect(runState(schedule('weekly-denials'), DESIGN_REPORTS)).toBe('blocked');
    expect(needsGlenwood(schedule('weekly-denials'), true, DESIGN_REPORTS)).toBe(false);
    expect(needsGlenwood({ report: SNAPSHOT, reports: ['general', 'glenwood-ar-aging'] }, false, DESIGN_REPORTS)).toBe(true);
    expect(runState(schedule('monthly-conversion'), DESIGN_REPORTS)).toBe('sent');
  });

  it('does not send to a recipient who is no longer active, and says so', () => {
    expect(skippedOf(['lane', 'morgan'], SAMPLE_RECIPIENTS)).toEqual(['morgan']);
    expect(lastText(schedule('daily-posted'), SAMPLE_RECIPIENTS)).toContain('Not sent to Riley Morgan: no longer active. The administrator was told');
    expect(lastText(schedule('weekly-cancel'))).not.toContain('Not sent to');
  });

  it('saves the filters with the schedule', () => {
    expect(filtersText(schedule('weekly-cancel').filters)).toBe('Marcus Reed, MD · Main office');
    expect(filtersText({ location: 'Main office' })).toBe('Main office');
    expect(filtersText()).toBe('');
  });

  it('takes a request for a report the system cannot produce yet', () => {
    expect(SAMPLE_REPORT_REQUESTS).toHaveLength(1);
    expect(SAMPLE_REPORT_REQUESTS[0].status).toBe('Requested');
    expect(requestLock({ name: '', shows: 'x', neededBy: 'y' })).toBe('Give the report a name.');
    expect(requestLock({ name: 'x', shows: ' ', neededBy: 'y' })).toBe('Say what the report should show.');
    expect(requestLock({ name: 'x', shows: 'x', neededBy: '' })).toBe('Say who needs the report.');
    expect(requestLock({ name: 'x', shows: 'x', neededBy: 'y' })).toBe('');
  });

  it('works out referral conversion by referring provider', () => {
    expect(conversionOf({ received: 9, scheduled: 7 })).toBe('78%');
    expect(conversionOf({ received: 0, scheduled: 0 })).toBe('-');
    expect(conversionTotal(SAMPLE_CONVERSION['Previous week'])).toEqual({ received: 24, scheduled: 15 });
    Object.values(SAMPLE_CONVERSION).flat().forEach(({ received, scheduled }) => expect(scheduled).toBeLessThanOrEqual(received));
  });

  it('schedules only reports of the catalogue, never this screen itself', () => {
    const ids = [...SCHEDULABLE, ...schedulable(DESIGN_REPORTS)].map(({ id }) => id);
    SAMPLE_REPORT_SCHEDULES.forEach((row) => { expect(reportsOf(row).length).toBeGreaterThan(0); reportsOf(row).forEach((id) => expect(ids).toContain(id)); });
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
