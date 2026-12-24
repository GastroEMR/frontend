/**
 * Schedule feature domain types.
 *
 * Row shapes come from the generated SDK, so a backend contract change surfaces
 * here as a type error. Only UI state (which view, what the filter panel holds)
 * is declared locally.
 */
import type {
  AppointmentCalendar,
  AppointmentDetail,
  AppointmentList,
  AppointmentTypeRef,
  LocationRef,
  PatientRef,
  ProviderRef,
  WaitlistEntry,
} from '../../sdk/schemas';

export type AppointmentRow = AppointmentList;
export type AppointmentDetailRow = AppointmentDetail;
export type AppointmentCalendarRow = AppointmentCalendar;

/**
 * A wait-list entry as the API *returns* it: the four references come back
 * expanded, where the generated type (shared with the write body) says uuid.
 */
export type WaitlistRow = Omit<WaitlistEntry, 'patient' | 'appointment_type' | 'provider' | 'location'> & {
  patient: PatientRef;
  appointment_type: AppointmentTypeRef;
  provider: ProviderRef | null;
  location: LocationRef | null;
};

/** The two ways the Appointments tab presents data. */
export type AppointmentView = 'list' | 'calendar';

/** Calendar granularity (react-big-calendar view names). */
export type AppointmentCalendarView = 'day' | 'week' | 'month';

/** The screen's tabs. `coverage`, `self-check-in` and `procedures` are designs on the dummy data (`hooks/use-coverage-run.ts`, `use-self-check-in.ts`, `use-procedure-orders.ts`). */
export type ScheduleTab = 'appointments' | 'encounters' | 'waitlist' | 'coverage' | 'self-check-in' | 'procedures';

/** Selected values in the filter panel — uuids the API filters on; empty = any. */
/** A rail's From / To pair, `YYYY-MM-DD`; empty = open-ended. */
export interface DateRange {
  from?: string;
  to?: string;
}

/** The Wait List tab's filter rail: each list is ORed within, ANDed across. */
export interface WaitlistFilters extends DateRange {
  providers: string[];
  locations: string[];
  appointmentTypes: string[];
  priorities: string[];
}

/** The Encounters tab's filter rail (signed / unsigned stays the tab's own switch). */
export interface EncounterFilters extends DateRange {
  providers: string[];
  /** Template names — a note keeps the name it was written on. */
  noteTypes: string[];
}

export interface AppointmentFilters {
  providers: string[];
  locations: string[];
  statuses: string[];
  appointmentTypes: string[];
  /** `clinical` / `procedure` / `infusion`. */
  careTypes: string[];
  /** `telehealth` / `in_person`; picking both is the same as neither. */
  modes: string[];
  /** The zone the period's days are read in; the browser's until changed. */
  timezone: string;
}
