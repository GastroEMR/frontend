import { useState } from 'react';
import { Box, ClickAwayListener, IconButton, Popper, Typography } from '@mui/material';
import { MaterialSymbol } from '../../../../components/common';
import { formatPhone } from '../../../../lib/formatters';
import type { PortalAppointment } from '../../../../sdk/schemas';
import { palette } from '../../../../theme/palette';
import { cancellationFeeLabel, noticeWindowDuration } from '../utils/appointment-format';
import { policyNoteSx, policyNoteTextSx } from './appointment-styles';

/** What the practice's cancellation policy means for this visit, in one sentence. */
function policySentence(a: PortalAppointment): string {
  const policy = a.cancellation;
  const call = a.location_phone ? ` call the practice on ${formatPhone(a.location_phone)}` : '';
  if (policy.fee <= 0) {
    return `Appointments can be cancelled or rescheduled at any time.${call ? ` For help,${call}.` : ''}`;
  }
  return `Appointments can be cancelled free of charge up to ${noticeWindowDuration(policy)} before the start time. `
    + `After that, a ${cancellationFeeLabel(policy)} fee applies — reschedule instead${call ? `, or${call}` : ''}.`;
}

/** The ⓘ beside Cancel: opens a white note with the cancellation policy; ✕ or a click elsewhere closes it. */
export default function CancellationPolicyNote({ appointment }: { appointment: PortalAppointment }) {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  return (
    <>
      <IconButton
        size="small"
        aria-label="Cancellation policy"
        aria-expanded={Boolean(anchor)}
        onClick={(event) => setAnchor(anchor ? null : event.currentTarget)}
        sx={{ p: 0.25 }}
      >
        <MaterialSymbol name="info" size={18} color={palette.text.secondary} />
      </IconButton>
      <Popper open={Boolean(anchor)} anchorEl={anchor} placement="top-end" sx={{ zIndex: (theme) => theme.zIndex.tooltip }}>
        <ClickAwayListener onClickAway={() => setAnchor(null)}>
          <Box role="note" sx={{ ...policyNoteSx, mb: 1 }}>
            <MaterialSymbol name="info" size={20} color={palette.text.secondary} />
            <Typography sx={policyNoteTextSx}>{policySentence(appointment)}</Typography>
            <IconButton size="small" aria-label="Close" onClick={() => setAnchor(null)} sx={{ p: 0.25, color: palette.text.secondary }}>
              <MaterialSymbol name="close" size={16} color={palette.text.secondary} />
            </IconButton>
          </Box>
        </ClickAwayListener>
      </Popper>
    </>
  );
}
