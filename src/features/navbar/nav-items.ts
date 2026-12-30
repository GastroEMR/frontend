/** A permission code, or several of which any one will do. */
export type PermissionRequirement = string | readonly string[];

export interface NavItem {
  label: string;
  path: string;
  /** When present, the item is a dropdown; `path` is the default sub-page. */
  children?: NavItem[];
  /**
   * The code(s) the account's role needs to see this section — any one of
   * them. Every item except Settings has one — `nav-items.test.ts` holds that.
   */
  permission?: PermissionRequirement;
}

/**
 * The app's navigation. `AppLayout` shows an item only when the signed-in
 * role grants its `permission`, and the same code guards the section's pages
 * (`requiredFor`). The API refuses on its own either way — this is what the
 * user sees, not what they may read.
 *
 * Every entry here has a real feature module under `src/features/<feature>/`
 * whose `routes.tsx` is spread into `App.tsx` — so no item can dead-end on the
 * `*` catch-all (which redirects to /login and reads like a surprise logout).
 * Keep that invariant: add the feature module and its route in the same change
 * as the nav item. `nav-items.test.ts` enforces it.
 *
 * Paths are the label kebab-cased, pluralised where the section is a collection
 * (Lead -> /leads, Patient -> /patients).
 */
export const ALL_NAV: NavItem[] = [
  { label: 'Dashboard', path: '/dashboard', permission: 'dashboard.view_dashboard' },
  { label: 'Lead', path: '/leads', permission: 'leads.view_leads' },
  {
    label: 'Schedule',
    path: '/schedule',
    // Its three tabs (`schedule-page` TABS) and booking: a role that may only book still gets in.
    permission: [
      'schedule.view_calendar', 'schedule.book_appointment', 'schedule.view_encounters', 'schedule.view_waitlist',
      'schedule.manage_waitlist',
    ],
  },
  { label: 'Patient', path: '/patients', permission: 'patients.view_directory' },
  { label: 'Communication', path: '/communications', permission: 'communications.view_chats' },
  { label: 'Fax & Referrals', path: '/referrals', permission: 'referrals.view_inbox' },
  {
    label: 'Task Management',
    path: '/task-management',
    permission: ['tasks.view_tasks', 'tasks.view_recalls'],
  },
  {
    label: 'Billing',
    path: '/billing',
    // Any billing tab the role can read opens the section; each tab hides itself without its own code.
    permission: [
      'billing.view_unbilled', 'billing.view_claims', 'billing.view_remits', 'billing.view_invoices',
      'billing.view_ar', 'billing.view_patient_account',
    ],
  },
  { label: 'Reports', path: '/reports', permission: ['reports.view_reports', 'reports.view_own_time'] },
  { label: 'Inventory', path: '/inventory', permission: 'inventory.view_sheet' },
  // No permission: everyone's own profile and password live under Settings.
  { label: 'Settings', path: '/settings' },
];

/**
 * Pages below a nav section that need a code of their own, or that sit
 * outside any nav section (`/encounters`). A path under a row here takes the
 * longest matching row; failing that, its nav item's code.
 */
export const ROUTE_PERMISSIONS: Record<string, PermissionRequirement> = {
  // Converting a lead lands here too (`?lead=`), so the lead's permission opens it.
  '/patients/new': ['patients.add_patient', 'leads.convert_lead'],
  '/schedule/check-in': ['schedule.complete_checkin', 'schedule.view_calendar'],
  // The chart's visit-note summary opens here as well.
  '/encounters': ['schedule.view_encounters', 'encounters.create_visit_note', 'chart.view_appointments_notes'],
  '/settings/documents': 'settings.view_templates',
  '/settings/appointment/availability': 'settings.view_availability',
  '/settings/practice': [
    'settings.view_practice_profile',
    'settings.view_locations',
    'users.view_user',
    'users.view_roles',
    'settings.view_print_configurations',
  ],
  '/settings/practice/profile': 'settings.view_practice_profile',
  '/settings/practice/locations': 'settings.view_locations',
  '/settings/practice/users': 'users.view_user',
  '/settings/practice/roles': 'users.view_roles',
  '/settings/practice/print-configuration': 'settings.view_print_configurations',
  '/settings/provider/patient-flag': 'settings.view_patient_flags',
  '/settings/master': 'settings.view_master_data',
  '/settings/master/data-import': 'settings.import_master_data',
  // Taking staff approval away is for whoever may change what each role can do.
  '/settings/ai-agents': 'users.edit_role_permissions',
  '/settings/audit-log': 'settings.view_audit_log',
  '/settings/reports/audit-logs': 'settings.view_audit_log',
  '/settings/reports/time-reports': ['reports.view_reports', 'reports.view_own_time'],
  // The recall list is `tasks.view_recalls` alone outside a patient's chart (KAN-2479).
  '/settings/reports/recall-reports': 'tasks.view_recalls',
  '/settings/reports/complications': 'complications.view_complications',
  '/settings/time-clock': ['reports.view_reports', 'reports.view_own_time'],
};

const isUnder = (path: string, prefix: string) =>
  path === prefix || path.startsWith(`${prefix}/`);

/** What a path needs — its longest `ROUTE_PERMISSIONS` row, else its nav item's. */
export function requiredFor(path: string): PermissionRequirement | undefined {
  const route = Object.keys(ROUTE_PERMISSIONS)
    .filter((prefix) => isUnder(path, prefix))
    .sort((a, b) => b.length - a.length)[0];
  if (route) return ROUTE_PERMISSIONS[route];
  return ALL_NAV.find((item) => isUnder(path, item.path))?.permission;
}
