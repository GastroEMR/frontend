import type { MaterialSymbolName } from '../../../components/common';

export interface PortalNavItem {
  /** Stable id — the active-row key, and the sub-feature folder's name. */
  id: string;
  label: string;
  icon: MaterialSymbolName;
  path: string;
}

/**
 * THE PATIENT PORTAL'S NAVIGATION — one array, two consumers.
 *
 * The sidebar renders it and `routes.tsx` builds a `<Route>` from every entry,
 * so moving Billing above Documents or renaming a section is a one-line change
 * here rather than an edit in two files that will eventually disagree. The
 * design makes the same argument for the same reason (`js/lib/shell.js`): the
 * alternative is eleven HTML files and one of them missed.
 *
 * ORDER AND GROUPING ARE THE DESIGN'S, and so is the flatness. Nothing here is
 * a group. Every section that had children turned out to have exactly one child
 * worth naming, and a chevron you must open to reach a single destination is a
 * click that buys nothing — so Billing's screens became tabs, Health Records
 * holds Medications and Allergies as tabs, and Forms holds Forms and Consents.
 *
 * NO COUNTS ON THE ROWS. The design carried "3 Pending" on Forms and "6 New" on
 * Messages and took both out: the nav is a list of places, and a number on one
 * has to be read before the word beside it means anything. What is outstanding
 * is the screen itself. One exception: Messages carries its unread total
 * (KAN-2179, KAN-2491) — a reply from the care team is the one thing a patient
 * cannot otherwise see without opening the screen. The sidebar draws it.
 *
 * Dashboard is first because sign-in lands there and the logo returns there.
 * Profile is second — above the errands, below the summary of them: a patient
 * checking what the practice holds should not scroll past eight rows to find
 * it, but it does not outrank the screen they were just dropped on.
 */
export const PORTAL_NAV: PortalNavItem[] = [
  { id: 'dashboard', label: 'Dashboard', icon: 'home', path: '/patient/dashboard' },
  { id: 'profile', label: 'Profile', icon: 'person', path: '/patient/profile' },
  // Singular, as the design labels it — one row about your visits, not a count.
  { id: 'appointment', label: 'Appointment', icon: 'calendar_month', path: '/patient/appointment' },
  // "Health Records", not "Medications & Allergies": the label would have to
  // grow every time the screen does, and results are the obvious next tab.
  {
    id: 'health-records',
    label: 'Health Records',
    icon: 'link',
    path: '/patient/health-records',
  },
  // Forms above Documents: forms are work the practice is waiting on,
  // documents are things already filed. Actionable first.
  { id: 'forms', label: 'Forms', icon: 'assignment', path: '/patient/forms' },
  { id: 'documents', label: 'Documents', icon: 'description', path: '/patient/documents' },
  {
    id: 'messages',
    label: 'Messages',
    icon: 'chat_bubble',
    path: '/patient/messages',
  },
  { id: 'billing', label: 'Billing', icon: 'attach_money', path: '/patient/billing' },
];

/** Where the portal opens: sign-in, the logo, and a bare `/patient` all land here. */
export const PORTAL_ROOT_PATH = PORTAL_NAV[0].path;
