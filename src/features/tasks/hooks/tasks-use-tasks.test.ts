import dayjs from '../../../lib/dayjs';
import { describe, expect, it } from 'vitest';
import { EMPTY_TASK_FILTERS } from '../constants/tasks-constants';
import { emptyTaskForm } from '../components/task-form-schema';
import { taskListParams, toApiTaskCreate } from './tasks-use-tasks';
import { defaultDueDate } from './tasks-use-recalls';

describe('taskListParams', () => {
  it('sends only what is set', () => {
    // All Tasks lists every status (KAN-2461), so it always asks for the scheduled rows; nothing else.
    const params = taskListParams('all', EMPTY_TASK_FILTERS);
    expect(Object.entries(params).filter(([, v]) => v !== undefined)).toEqual([['include_future', true]]);
    expect(taskListParams('mine', EMPTY_TASK_FILTERS)).toMatchObject({ mine: true, sent_by_me: undefined, include_future: undefined });
    expect(taskListParams('mine', { ...EMPTY_TASK_FILTERS, sentByMe: true })).toMatchObject({ mine: undefined, sent_by_me: true });
    expect(
      taskListParams('all', { ...EMPTY_TASK_FILTERS, statuses: ['overdue', 'scheduled'], showFuture: true, ownership: ['unowned'] }),
    ).toMatchObject({ status: 'overdue,scheduled', include_future: true, ownership: 'unowned' });
  });
});

describe('toApiTaskCreate', () => {
  it('fans recipients out into user / role entries', () => {
    const body = toApiTaskCreate({
      ...emptyTaskForm(),
      recipients: ['user:u1', 'role:r1'],
      subject: ' Call ',
      dueDate: '',
      startDate: '2026-09-21',
    });
    expect(body.recipients).toEqual([{ user: 'u1' }, { role: 'r1' }]);
    expect(body).toMatchObject({ subject: 'Call', patient: null, due_date: null, start_date: '2026-09-21' });
  });
});

describe('defaultDueDate', () => {
  it('adds timeframe × unit to today', () => {
    const today = dayjs('2026-09-21');
    expect(defaultDueDate({ timeframe: 3, unit: 'YEAR' }, today)).toBe('2029-09-21');
    expect(defaultDueDate({ timeframe: 6, unit: 'MONTH' }, today)).toBe('2027-03-21');
    expect(defaultDueDate({ timeframe: 2, unit: 'WEEK' }, today)).toBe('2026-10-05');
    expect(defaultDueDate(undefined)).toBe('');
  });
});
