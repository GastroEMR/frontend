import { Box } from '@mui/material';
import type { BadgeTone } from '../types';
import SettingsToneChip, { type ChipTone } from '../../settings/components/settings-tone-chip';
import { MaterialSymbol } from '../../../components/common';
import { agentPillSx, statPillSx } from './referral-badges-styles';

/** The referral tone families on the shared pill. */
const TONES: Record<BadgeTone, ChipTone> = {
  info: 'info',
  warning: 'caution',
  success: 'success',
  critical: 'critical',
  neutral: 'muted',
};

/** Soft status/priority pill, tinted by tone family. */
export function TonePill({ tone, label }: { tone: BadgeTone; label: string }) {
  return <SettingsToneChip tone={TONES[tone]} label={label} />;
}

/** Where an agent stands with a record: marked, so it never reads as the record's own status. */
export function AgentPill({ tone, label }: { tone: BadgeTone; label: string }) {
  return (
    <SettingsToneChip
      tone={TONES[tone]}
      label={
        <Box component="span" sx={agentPillSx}>
          <MaterialSymbol name="auto_awesome" size={13} />
          {label}
        </Box>
      }
    />
  );
}

/** STAT is not a status and not a priority — it is "how fast". Own mark. */
export function StatPill() {
  return (
    <Box component="span" sx={statPillSx}>
      STAT
    </Box>
  );
}
