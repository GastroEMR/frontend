import SettingsToneChip, { type ChipTone } from '../../../settings/components/settings-tone-chip';

export type PatientChipTone = 'informative' | 'positive' | 'neutral' | 'warning' | 'negative';

/** The patient screens' tone names, on the shared pill's deeper-tinted family. */
const TONES: Record<PatientChipTone, ChipTone> = {
  informative: 'info',
  positive: 'success',
  neutral: 'neutral',
  warning: 'warning',
  negative: 'negative',
};

export default function PatientToneChip({ label, tone }: { label: string; tone: PatientChipTone }) {
  return <SettingsToneChip label={label} tone={TONES[tone]} />;
}
