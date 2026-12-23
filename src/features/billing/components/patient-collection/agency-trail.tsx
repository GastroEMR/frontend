import { Box, Typography } from '@mui/material';
import { formatDateTime } from '../../../../lib/formatters';
import type { AgencyStint, CollectionCharge } from '../../../../sdk/schemas';
import { palette } from '../../../../theme/palette';
import SettingsToneChip from '../../../settings/components/settings-tone-chip';

const small = { fontSize: 12, color: palette.text.secondary } as const;
const sent = (h: AgencyStint) => `Sent ${formatDateTime(h.sent_at)}${h.ended === 'removed' ? ` · Taken back ${formatDateTime(h.ended_at)}` : ''}`;

/**
 * Where an invoice has been sent, newest first. The agency it is with now is one two-line block (name and CR
 * code, then address and date); every earlier send is a single muted line under it. Two weights and two colours
 * throughout: bold dark for the current agency's name, regular grey for everything else. Nothing for an invoice that
 * never went.
 */
export default function AgencyTrail({ charge }: { charge: CollectionCharge }) {
  const [first, ...rest] = charge.agency_history;
  if (!first) return null;
  const current = first.ended ? null : first;
  const earlier = current ? rest : charge.agency_history;
  return (
    <Box sx={{ mt: 0.75 }}>
      {current && (
        <Box>
          <Typography sx={{ fontSize: 13, fontWeight: 600 }}>
            {current.agency || current.agency_email}
            <Box component="span" sx={{ ...small, fontSize: 13, fontWeight: 400 }}> · {current.reference}</Box>
          </Typography>
          <Typography sx={small}>{current.agency_email} · {sent(current)}</Typography>
        </Box>
      )}
      {earlier.length > 0 && (
        <Box sx={{ mt: current ? 0.75 : 0 }}>
          <Typography sx={{ ...small, fontWeight: 600, mb: 0.25 }}>Earlier</Typography>
          {earlier.map((h) => (
            <Typography key={`${h.reference}-${h.sent_at}`} sx={small}>
              {h.agency || h.agency_email} · {h.agency_email} · {h.reference} · {sent(h)}
            </Typography>
          ))}
        </Box>
      )}
    </Box>
  );
}

/** How many times the invoice went to an agency, beside its number. One per hand-off (a first send, a move to another agency, a send after being taken back); a resend to the same agency is not a new one. Nothing for an invoice that never went. */
export function AgencySentChip({ charge }: { charge: CollectionCharge }) {
  const n = charge.agency_history.length;
  return n ? <SettingsToneChip label={`Sent ${n} ${n === 1 ? 'time' : 'times'}`} tone="neutral" outlined /> : null;
}
