import type { AgentPill } from '../../referrals/components/referral-badges';
import type { CoverageStatus } from '../hooks/use-coverage-run';

/** Where the agent stands with a visit. Only "Needs a person" is red. */
/** Why a sent estimate turned out wrong. The biller reads these to change the rules. */
export const WRONG_REASONS = ['The plan paid differently', 'A code was missing or extra', 'The wrong copay was used', 'A second insurance was not counted', 'Other'] as const;

export const COVERAGE_BADGE: Record<CoverageStatus, Parameters<typeof AgentPill>[0]> = {
  review: { label: 'Needs approval', tone: 'warning' },
  changed: { label: 'Amount changed', tone: 'warning' },
  person: { label: 'Needs a person', tone: 'critical' },
  waiting: { label: 'Waiting for payer', tone: 'info' },
  sent: { label: 'Approved and sent', tone: 'success' },
  alone: { label: 'Sent by agent', tone: 'info' },
  withdrawn: { label: 'Withdrawn', tone: 'neutral' },
  dismissed: { label: 'Dismissed', tone: 'neutral' },
};
