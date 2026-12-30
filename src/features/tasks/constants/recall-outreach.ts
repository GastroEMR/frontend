import type { AgentPill } from '../../referrals/components/referral-badges';
import type { OutreachStatus } from '../data/recall-outreach-data';

/** Where the agent stands with a patient, in the order the batch lists them. Only "Needs a person" is red. */
export const OUTREACH_BADGE: Record<OutreachStatus, Parameters<typeof AgentPill>[0]> = {
  person: { label: 'Needs a person', tone: 'critical' },
  call: { label: 'Call task', tone: 'warning' },
  waiting: { label: 'Waiting for reply', tone: 'info' },
  sent: { label: 'Text sent', tone: 'info' },
  booked: { label: 'Booked', tone: 'success' },
  out: { label: 'Opted out', tone: 'neutral' },
  closed: { label: 'Closed', tone: 'neutral' },
  halted: { label: 'Stopped by staff', tone: 'neutral' },
};

/** Setting up a batch. The values are also its place in the URL. */
export const SETUP_STEPS = [
  { value: 'patients', label: '1. Patients' },
  { value: 'message', label: '2. Recall notice' },
  { value: 'approve', label: '3. Approve' },
] as const;
export type SetupStep = (typeof SETUP_STEPS)[number]['value'];
export const isSetupStep = (value: string): value is SetupStep => SETUP_STEPS.some((step) => step.value === value);
