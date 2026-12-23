import type { MaterialSymbolName } from '../../components/common';
import type { PermissionRequirement } from '../navbar/nav-items';

export type DashboardBusinessUnit = 'ASC' | 'Clinic';

/** Six semantic tones a block can carry; maps onto palette ramps. */
export type StatusTone = 'success' | 'brand' | 'info' | 'warning' | 'critical' | 'neutral';

export interface DashboardStatus {
  label: string;
  tone: StatusTone;
  /** A slot that is not work you will do (cancelled, no-show): struck through. */
  isVoid: boolean;
}

export interface DashboardAppointment {
  id: string;
  /** YYYY-MM-DD */
  date: string;
  /** Minutes from midnight. */
  start: number;
  /** Minutes. */
  length: number;
  mrn: string;
  patient: string;
  patientUuid: string;
  reason: string;
  status: DashboardStatus;
  /** The location's unit (`ASC` / `Clinic`); blank when the booking has no location. */
  businessUnit: string;
  /** Who the booking is with — shown to staff, whose day spans providers. */
  provider: string;
  /** The appointment type ("Follow-up"); blank when the booking has none. */
  visitType: string;
  /** The location's name, or "Telehealth" for a video visit with none; blank otherwise. */
  location: string;
}

/** One block of the hours I work on the shown day, in minutes from its local midnight. */
export interface WorkWindow {
  start: number;
  end: number;
  /** "Fargo" */
  site: string;
  businessUnit: string;
}

/** Leave, CME, an audit — a named reason a span is not available. */
export interface BlockedSpan {
  start: number;
  end: number;
  title: string;
}

export interface MessageThread {
  id: string;
  name: string;
  preview: string;
  /** "10:31 AM" */
  at: string;
  unread: number;
  urgent: boolean;
}


export interface QuickAction {
  label: string;
  icon: MaterialSymbolName;
  to: string;
  title: string;
  /** Hidden from a role that does not hold it. */
  permission: PermissionRequirement;
}
