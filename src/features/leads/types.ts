/** Shapes for the Leads screen. Static UI only — no endpoint exists yet. */

export type LeadStatus = 'new' | 'draft' | 'converted' | 'rejected';

export interface Lead {
  id: string; // e.g. 'LD-10245'
  firstName: string;
  lastName: string;
  /** ISO date (YYYY-MM-DD). */
  dob: string;
  phone: string | null;
  email: string;
  source: string;
  /** ISO timestamp. */
  submittedAt: string;
  status: LeadStatus;
  rejection?: { reason: string; note?: string; by: string; at: string };
  conversion?: { patientUuid: string; patientName: string; mrn: string; by: string; at: string };
}

/** The two lists the screen shows. Lives in the URL (`/leads/<tab>`). */
export type LeadTab = 'active' | 'rejected';

export type LeadDateRange = '' | 'today' | '7' | '30' | 'custom';

/** Filter-panel state. Chips count and the panel read/write the same object. */
export interface LeadFilters {
  statuses: LeadStatus[];
  sources: string[];
  date: LeadDateRange;
  /** ISO dates, only read when `date === 'custom'`. */
  from: string | null;
  to: string | null;
}

export type LeadSortKey = 'name' | 'submittedAt' | 'status';
export type SortDirection = 'asc' | 'desc';
export interface LeadSortState {
  key: LeadSortKey;
  direction: SortDirection;
}

/** A patient-directory row, as the duplicate check sees it. */
export interface DirectoryPatient {
  mrn: string;
  name: string;
  dob: string;
  phone: string | null;
  email: string | null;
}
