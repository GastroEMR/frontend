import type { AppointmentSystemCodeEnum } from '../../../../sdk/schemas';

export const STATUS_NAME_MAX_LENGTH = 60;

/** The seeded name of each system code — what a status was before the practice renamed it. */
export const ORIGINAL_STATUS_LABEL: Record<AppointmentSystemCodeEnum, string> = {
  scheduled: 'Scheduled',
  confirmed: 'Confirmed',
  checked_in: 'Checked In',
  in_triage: 'In Triage',
  ready_encounter: 'Ready for Encounter',
  in_progress: 'In Encounter',
  completed: 'Completed',
  cancelled: 'Cancelled',
  no_show: 'No Show',
  rescheduled: 'Rescheduled',
  reschedule_req: 'Reschedule Requested',
};

/** How long before the appointment a cancellation starts attracting a fee. */
export const CANCELLATION_WINDOW_UNIT_OPTIONS = [
  { value: 'hour', label: 'Hours' },
  { value: 'day', label: 'Days' },
];

/** A cancellation window longer than a fortnight is not a late-cancellation rule. */
export const MAX_CANCELLATION_WINDOW_HOURS = 336;

/** Flat fees are capped well above any single visit, as a typo guard only. */
export const MAX_CANCELLATION_FEE_AMOUNT = 10000;
