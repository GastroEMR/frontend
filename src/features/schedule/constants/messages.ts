/**
 * Every success toast the scheduler raises, in one place and one shape — "<Thing> <done> successfully." — the same
 * as the encounter's `MSG`. Errors keep going through `describeApiError(error, fallback)`.
 */
export const MSG = {
  appointmentBooked: 'Appointment booked successfully.',
  appointmentUpdated: 'Appointment updated successfully.',
  appointmentRescheduled: 'Appointment rescheduled successfully.',
  appointmentCancelled: 'Appointment cancelled successfully.',
  appointmentNoShow: 'Appointment marked as no-show.',
  rescheduleRequestCancelled: 'Reschedule request cancelled successfully. The appointment is back to Scheduled.',
  waitlistAdded: 'Patient added to the wait list successfully.',
  waitlistUpdated: 'Wait list entry updated successfully.',
  waitlistRemoved: 'Wait list entry removed successfully.',
  waitlistBooked: 'Appointment booked from the wait list successfully.',
  triageDraftSaved: 'Triage saved as draft successfully.',
  triageCompleted: 'Triage completed successfully. The patient is ready for the encounter.',
  consentsSigned: 'Consent documents signed successfully.',
  checkInIncomplete: (steps: string[]) => `Complete these sections before completing check-in: ${steps.join(', ')}.`,
};
