import SettingsToneChip, { type ChipTone } from '../../settings/components/settings-tone-chip';

/** Only the two tones the dashboard needs. */
const TONES: Record<'positive' | 'negative', ChipTone> = { positive: 'success', negative: 'critical' };

interface DashboardChipProps {
  tone?: keyof typeof TONES;
  children: React.ReactNode;
}

export default function DashboardChip({ tone = 'positive', children }: DashboardChipProps) {
  return <SettingsToneChip label={children} tone={TONES[tone]} />;
}
