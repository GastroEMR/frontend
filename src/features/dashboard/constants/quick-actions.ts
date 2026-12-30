import type { QuickAction } from '../types';

export const QUICK_ACTIONS: QuickAction[] = [
  { label: 'New Patient', icon: 'person_add', to: '/patients/new', title: 'Register a new patient', permission: 'patients.add_patient' },
  { label: 'Book Appointment', icon: 'calendar_month', to: '/schedule', title: 'Open the scheduler', permission: 'schedule.book_appointment' },
  { label: 'My Tasks', icon: 'assignment', to: '/task-management?tab=mine', title: 'Tasks assigned to me', permission: 'tasks.view_tasks' },
  { label: 'Fax & Referrals', icon: 'send', to: '/referrals', title: 'The referral list, and incoming and outgoing faxes', permission: 'referrals.view_inbox' },
  { label: 'Reports', icon: 'bar_chart', to: '/reports', title: 'Operational and clinical reports', permission: ['reports.view_reports', 'reports.view_own_time'] },
];
