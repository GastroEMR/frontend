import { describe, expect, it } from 'vitest';
import { dashboardGrid, widgetsFor } from './use-dashboard-widgets';

const FULL = [
  'schedule.view_calendar', 'dashboard.view_my_schedule', 'tasks.view_tasks', 'reports.view_own_time',
  'dashboard.view_messages_widget', 'communications.view_chats', 'dashboard.use_quick_actions', 'patients.add_patient',
];

describe('widgetsFor', () => {
  it('shows nothing to a role with no codes', () => {
    expect(Object.values(widgetsFor([])).some(Boolean)).toBe(false);
  });

  it('needs the module code as well as the widget code', () => {
    expect(widgetsFor(['dashboard.view_my_schedule']).schedule).toBe(false);
    expect(widgetsFor(['dashboard.view_messages_widget']).messages).toBe(false);
  });

  it('shows every widget to a full grant', () => {
    expect(Object.values(widgetsFor(FULL)).every(Boolean)).toBe(true);
  });

  it('hides quick actions when the role can do none of them', () => {
    expect(widgetsFor(['dashboard.use_quick_actions']).quickActions).toBe(false);
    expect(widgetsFor(['dashboard.use_quick_actions', 'reports.view_own_time']).quickActions).toBe(true);
  });
});

describe('dashboardGrid', () => {
  const grid = (schedule: boolean, messages: boolean, quickActions: boolean) =>
    dashboardGrid({ schedule, messages, quickActions });
  const TWO_UP = 'minmax(0, 1fr) 460px';

  it.each([
    [true, true, true, { columns: TWO_UP, rail: true, quickStrip: false }],
    [true, true, false, { columns: TWO_UP, rail: true, quickStrip: false }],
    [true, false, true, { columns: undefined, rail: false, quickStrip: true }],
    [true, false, false, { columns: undefined, rail: false, quickStrip: false }],
    [false, true, true, { columns: TWO_UP, rail: false, quickStrip: false }],
    [false, true, false, { columns: undefined, rail: false, quickStrip: false }],
    [false, false, true, { columns: undefined, rail: false, quickStrip: false }],
    [false, false, false, { columns: undefined, rail: false, quickStrip: false }],
  ])('schedule=%s messages=%s quick=%s', (schedule, messages, quick, expected) => {
    expect(grid(schedule, messages, quick)).toEqual(expected);
  });
});
