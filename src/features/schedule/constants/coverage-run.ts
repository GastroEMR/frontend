import type { AgentPill } from '../../referrals/components/referral-badges';
import type { CoverageStatus } from '../hooks/use-coverage-run';

/** Where the agent stands with a visit. Only "Needs a person" is red. */
export const COVERAGE_BADGE: Record<CoverageStatus, Parameters<typeof AgentPill>[0]> = {
  review: { label: 'Needs approval', tone: 'warning' },
  changed: { label: 'Amount changed', tone: 'warning' },
  person: { label: 'Needs a person', tone: 'critical' },
  waiting: { label: 'Waiting for payer', tone: 'info' },
  sent: { label: 'Approved and sent', tone: 'success' },
  withdrawn: { label: 'Withdrawn', tone: 'neutral' },
  dismissed: { label: 'Dismissed', tone: 'neutral' },
};
