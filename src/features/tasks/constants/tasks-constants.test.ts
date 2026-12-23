import dayjs from '../../../lib/dayjs';
import { describe, expect, it } from 'vitest';
import {
  activeTaskFilterCount,
  allowedTabs,
  commentWhen,
  dueLabel,
  EMPTY_TASK_FILTERS,
  isAutoTask,
  nextStep,
  presetDate,
  recallInterval,
  statusesFromParam,
  taskCategoryLabel,
  taskTypeLabel,
  TASK_TABS,
} from './tasks-constants';

const today = dayjs('2026-09-21T10:00:00');

describe('dueLabel', () => {
  it('names the near dates and formats the rest', () => {
    expect(dueLabel(null)).toBe('—');
    expect(dueLabel('2026-09-21', today)).toBe('Today');
    expect(dueLabel('2026-09-22', today)).toBe('Tomorrow');
    expect(dueLabel('2026-09-20', today)).toBe('Yesterday');
    expect(dueLabel('2026-09-24', today)).toBe('In 3 days');
    expect(dueLabel('2026-09-18', today)).toBe('3 days ago');
    expect(dueLabel('2026-10-30', today)).toBe('10-30-2026');
  });
});

describe('nextStep', () => {
  it('follows the state table', () => {
    expect(nextStep('open')).toBe('start');
    expect(nextStep('in_progress')).toBe('complete');
    expect(nextStep('completed')).toBe('reopen');
    expect(nextStep('cancelled')).toBe('reopen');
  });
});

describe('commentWhen', () => {
  it('is relative inside a week', () => {
    expect(commentWhen(today.toISOString(), today)).toBe('just now');
    expect(commentWhen(today.subtract(5, 'minute').toISOString(), today)).toBe('5 min ago');
    expect(commentWhen(today.subtract(3, 'hour').toISOString(), today)).toBe('3 h ago');
    expect(commentWhen(today.subtract(2, 'day').toISOString(), today)).toBe('2 d ago');
    expect(commentWhen(today.subtract(20, 'day').toISOString(), today)).toBe('09-01-2026');
  });
});

describe('date presets', () => {
  it('lands on the day it names', () => {
    expect(presetDate(3, today)).toBe('2026-09-24');
  });
});

describe('filters and intervals', () => {
  it('counts active filters and words an interval', () => {
    expect(activeTaskFilterCount(EMPTY_TASK_FILTERS)).toBe(0);
    expect(activeTaskFilterCount({ ...EMPTY_TASK_FILTERS, statuses: ['overdue'], showFuture: true })).toBe(2);
    expect(recallInterval(3, 'YEAR')).toBe('3 years');
    expect(recallInterval(1, 'MONTH')).toBe('1 month');
  });
});

describe('taskCategoryLabel', () => {
  it('names the type, not "General", for an ungrouped type (KAN-2477)', () => {
    expect(taskCategoryLabel('clinical')).toBe('Clinical');
    expect(taskCategoryLabel('prescription')).toBe('Prescription');
    expect(taskCategoryLabel('general')).toBe('General');
    expect(taskCategoryLabel('external_document')).toBe('External Documents');
  });
});

describe('taskTypeLabel', () => {
  it("names an auto task by its own Task Type, a sent one by its category", () => {
    expect(taskTypeLabel({ type_name: 'Colonoscopy Review', task_type: 'service_document' })).toBe('Colonoscopy Review');
    expect(taskTypeLabel({ type_name: '', task_type: 'failed_fax' })).toBe('Failed fax');
  });

  it('tells a system task from a sent one', () => {
    expect(isAutoTask({ type_name: 'Complete Encounter' })).toBe(true);
    expect(isAutoTask({ type_name: '' })).toBe(false);
  });
});

describe('allowedTabs', () => {
  const holding = (...codes: string[]) => (required: readonly string[]) => required.some((c) => codes.includes(c));
  const values = (codes: string[]) => allowedTabs(TASK_TABS, holding(...codes)).map((t) => t.value);

  it('shows only the readable tabs', () => {
    expect(values(['tasks.view_tasks', 'tasks.create_task', 'tasks.work_task'])).toEqual(['all', 'mine']); // CRNA, Technician, Billing, Inventory
    expect(values(['tasks.view_recalls'])).toEqual(['recalls']);
    // Another recall code does not open Task Management's list; only the view code does (KAN-2479).
    expect(values(['tasks.view_tasks', 'chart.add_recall', 'tasks.create_recall', 'chart.view_recalls'])).toEqual(['all', 'mine']);
    expect(values(['tasks.view_tasks', 'tasks.view_recalls'])).toEqual(['all', 'mine', 'recalls']);
  });

  it('opens a patient chart to the chart codes too', () => {
    const chart = allowedTabs(TASK_TABS, holding('chart.add_recall'), true).map((t) => t.value);
    expect(chart).toEqual(['recalls']);
  });
});

describe('statusesFromParam', () => {
  it('keeps known display statuses from a deep link and drops the rest', () => {
    expect(statusesFromParam('open,in_progress,overdue')).toEqual(['open', 'in_progress', 'overdue']);
    expect(statusesFromParam('open,bogus,')).toEqual(['open']);
    expect(statusesFromParam(null)).toEqual([]);
  });
});
