import SettingsToneChip, { type ChipTone } from '../../settings/components/settings-tone-chip';
import { LEAD_STATUS_META } from '../data/leads-mock-data';
import type { LeadStatus } from '../types';

/** The lead tones on the shared pill — a "New" here is the same indigo as an info badge elsewhere. */
const TONES: Record<(typeof LEAD_STATUS_META)[LeadStatus]['tone'], ChipTone> = {
  informative: 'info',
  warning: 'yellow',
  positive: 'success',
  negative: 'critical',
};

export default function LeadStatusChip({ status }: { status: LeadStatus }) {
  const { label, tone } = LEAD_STATUS_META[status];
  return <SettingsToneChip label={label} tone={TONES[tone]} />;
}
