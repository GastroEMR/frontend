import type { EligibilityCheckResponse } from '../../../sdk/schemas';
import { palette } from '../../../theme/palette';

/** What "Check eligibility" answers, coloured by how good the news is. */
export const ELIGIBILITY_TONE: Record<EligibilityCheckResponse['status'], { bg: string; text: string; label: string }> = {
  active: { bg: palette.positive['01'], text: palette.positive.main, label: 'Active' },
  inactive: { bg: palette.warning['01'], text: palette.warning['70'], label: 'Coverage has lapsed' },
  no_coverage: { bg: palette.negative['01'], text: palette.negative.main, label: 'No insurance on file' },
  // The payer check itself failed (no answer from the clearinghouse) — not a finding about the coverage.
  error: { bg: palette.negative['01'], text: palette.negative.main, label: 'The check could not be completed' },
};

/** The Appointments tab's shield, by the last check run for the visit (`never` = none yet). */
export const ELIGIBILITY_SHIELD: Record<EligibilityCheckResponse['status'] | 'never', { color: string; label: string }> = {
  active: { color: palette.positive.main, label: 'Eligible' },
  inactive: { color: palette.negative.main, label: 'Not eligible' },
  no_coverage: { color: palette.negative.main, label: 'No insurance on file' },
  // Not the red of "Not eligible": an unanswered check says nothing about the coverage.
  error: { color: palette.warning['70'], label: 'Eligibility not verified' },
  never: { color: palette.text.secondary, label: 'Not checked yet' },
};
