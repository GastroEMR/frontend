import SettingsToneChip, { type ChipTone } from '../../settings/components/settings-tone-chip';

const TONE: Record<string, { tone: ChipTone; label: string }> = {
  urgent: { tone: 'critical', label: 'Urgent' },
  soon: { tone: 'warning', label: 'Soon' },
  routine: { tone: 'info', label: 'Routine' },
};

export default function WaitlistPriorityBadge({ priority }: { priority?: string }) {
  return <SettingsToneChip {...(TONE[priority ?? 'routine'] ?? TONE.routine)} />;
}
