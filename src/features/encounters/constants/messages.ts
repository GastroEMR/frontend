/**
 * Every toast the encounter raises, in one place. Builders take the thing's
 * own name (a document's `spec.title`, a log's title), so a sentence can never
 * drift from what the screen calls it. Errors from the API go through
 * `describeApiError(error, fallback)` with one of the `failed*` fallbacks.
 */
export const MSG = {
  /** KAN-1826: the checklist waits for the patient's procedure consent (same words as the API's 409). */
  consentFirst: 'Patient consent must be signed before the pre-procedure checklist can be completed.',
  /** KAN-846 AC3: the pre-op H&P follows the patient into the room (same words as the API's 409). */
  checklistFirst: 'The pre-procedure checklist must be signed (patient consented and in the procedure room) before the pre-op history and physical can be signed.',
  /** "Pre-op history and physical signed successfully." */
  signed: (what: string) => `${what} signed successfully.`,
  /** KAN-2000: the procedure consent, signed on its step or in Kiosk mode — the "[Object] [action] successfully." form. */
  consentSigned: 'Consent signed successfully.',
  /** "Discharge instructions saved successfully." — a document filed by saving it. */
  saved: (what: string) => `${what} saved successfully.`,
  reopened: (what: string) => `${what} reopened for changes.`,
  recorded: (what: string) => `${what} entry recorded successfully.`,
  updated: (what: string) => `${what} entry updated successfully.`,
  deleted: (what: string) => `${what} deleted successfully.`,
  ended: (what: string) => `${what} entry ended successfully.`,
  added: (what: string) => `${what} added successfully.`,
  defaultSaved: 'Default saved successfully.',
  defaultApplied: 'Default applied successfully.',
  noBlanksToFill: 'No blank answers to fill.',
  encounterClosed: 'Encounter closed successfully.',
  dischargeApproved: 'Discharge approved successfully.',
  dischargeApprovalRemoved: 'Discharge approval removed successfully.',
  pdfDownloaded: 'PDF downloaded successfully.',
  /** "Colonoscopy Report saved as draft." — the report's explicit Save as Draft. */
  draftSaved: (what: string) => `${what} saved as draft.`,
  reportGenerated: 'Report generated and filed to the chart.',
  faxQueued: 'Fax queued with SRFax — Document Out → Fax shows when it is sent.',
  /** Errors that have no API message of their own. */
  pdfFailed: 'Could not generate the PDF. Please try again.',
  stillToAnswer: (items: string[]) => `Still to answer: ${items.join(', ')}.`,
  /** `describeApiError` fallbacks. */
  failedSave: (what: string) => `The ${what} could not be saved.`,
  failedSign: (what: string) => `The ${what} could not be signed.`,
  failedReopen: (what: string) => `Could not reopen the ${what}.`,
  failedDelete: (what: string) => `Could not delete the ${what}.`,
  failedFile: 'The report could not be filed to the chart.',
  /** A result that only partly worked, raised as a warning toast. */
  reportFilingFailed: 'Report signed; filing its PDF to the chart failed — Download it from here.',
  notSavedOnLeave: (fields: string[]) => `Not saved, needs fixing first: ${fields.join(', ')}. Everything else was saved.`,
} as const;
