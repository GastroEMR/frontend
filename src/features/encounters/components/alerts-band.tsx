import { useState } from 'react';
import { Box, ButtonBase, Typography } from '@mui/material';
import { MaterialSymbol } from '../../../components/common';
import { formatDate } from '../../../lib/formatters';
import type { EncounterDetail } from '../../../sdk/schemas';
import { palette } from '../../../theme/palette';
import { badgeToneSx } from './styles';

type Tone = 'critical' | 'warning' | 'neutral';
const PRIORITY: Record<string, { label: string; tone: Tone }> = {
  HIGH: { label: 'High', tone: 'critical' }, MEDIUM: { label: 'Medium', tone: 'warning' }, LOW: { label: 'Low', tone: 'neutral' },
};
const TONE: Record<Tone, { bg: string; fg: string; border: string }> = {
  critical: { bg: palette.negative['05'], fg: palette.negative['70'], border: palette.negative['30'] },
  warning: { bg: palette.warning['01'], fg: palette.warning['70'], border: palette.warning['02'] },
  neutral: { bg: palette.neutral['05'], fg: palette.text.secondary, border: palette.neutral['10'] },
};

const BADGE_TONE = { critical: 'negative', warning: 'warning', neutral: 'neutral' } as const;
function Badge({ label, tone }: { label: string; tone: Tone }) {
  return <Typography component="span" sx={badgeToneSx(BADGE_TONE[tone])}>{label}</Typography>;
}

/**
 * The band over every document (design `encv__alerts`): the chart's
 * encounter-time alert notes with a priority badge and "author · date";
 * with none authored, the patient's allergies stand in, badged "Allergies".
 * Collapsed by default. Hidden when there is nothing — no demo text.
 */
export default function AlertsBand({ encounter }: { encounter: EncounterDetail }) {
  const [open, setOpen] = useState(false);
  const items = encounter.alerts.length
    ? encounter.alerts.map((a) => ({
      key: a.uuid, text: a.text, priority: PRIORITY[a.priority] ?? PRIORITY.LOW,
      by: [a.created_by_name, a.created_at ? formatDate(a.created_at) : ''].filter(Boolean).join(' · '),
    }))
    : encounter.patient.allergies.map((a) => ({ key: `allergy-${a}`, text: a, priority: { label: 'Allergies', tone: 'critical' as Tone }, by: '' }));
  if (items.length === 0) return null;
  const tone: Tone = items.some((i) => i.priority.tone === 'critical') ? 'critical' : 'warning';
  const bar = tone === 'critical' ? palette.negative.main : palette.warning['50'];

  return (
    <Box sx={{ mx: 1.5, mt: 1.5, borderRadius: '6px', border: `1px solid ${TONE[tone].border}`, borderLeftWidth: 4, borderLeftColor: bar, backgroundColor: tone === 'critical' ? palette.negative['01'] : palette.warning['01'] }}>
      <ButtonBase onClick={() => setOpen((v) => !v)} aria-expanded={open} sx={{ width: '100%', justifyContent: 'space-between', px: 1.25, py: 0.625, gap: 1 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, minWidth: 0, flexWrap: 'wrap' }}>
          <Box component="span" sx={{ color: bar, display: 'inline-flex' }}><MaterialSymbol name="warning" size={16} /></Box>
          <Typography sx={{ fontSize: 12.5, fontWeight: 600, color: TONE[tone].fg }}>{items.length} active {items.length === 1 ? 'alert' : 'alerts'}</Typography>
          {!open && items.slice(0, 4).map((item) => (
            <Typography key={item.key} component="span" sx={{ fontSize: 11, px: 0.75, py: 0.125, borderRadius: '999px', backgroundColor: TONE[item.priority.tone].bg, color: TONE[item.priority.tone].fg, maxWidth: 220, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {item.text}
            </Typography>
          ))}
        </Box>
        <Box component="span" aria-hidden sx={{ color: palette.text.secondary, display: 'inline-flex', transition: 'transform 120ms ease-out', transform: open ? 'rotate(180deg)' : 'none' }}>
          <MaterialSymbol name="keyboard_arrow_down" size={18} />
        </Box>
      </ButtonBase>
      {open && (
        <Box component="ul" sx={{ listStyle: 'none', m: 0, px: 1.5, pb: 1.25, display: 'flex', flexDirection: 'column', gap: 1 }}>
          {items.map((item) => (
            <Box component="li" key={item.key} sx={{ pt: 1, borderTop: `1px solid ${TONE[tone].border}` }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, flexWrap: 'wrap' }}>
                <Typography sx={{ fontSize: 13, fontWeight: 600, color: palette.text.primary }}>{item.text}</Typography>
                <Badge label={item.priority.label} tone={item.priority.tone} />
              </Box>
              {item.by && <Typography sx={{ fontSize: 11.5, color: palette.text.secondary, mt: 0.25 }}>{item.by}</Typography>}
            </Box>
          ))}
        </Box>
      )}
    </Box>
  );
}
