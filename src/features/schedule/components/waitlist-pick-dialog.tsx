import { Box, ButtonBase, Skeleton, Typography } from '@mui/material';
import dayjs, { type Dayjs } from '../../../lib/dayjs';
import { CustomButton, CustomDialog, MaterialSymbol } from '../../../components/common';
import SettingsToneChip from '../../settings/components/settings-tone-chip';
import { describeApiError } from '../../../lib/api-error';
import { palette } from '../../../theme/palette';
import { useWaitlistMatches } from '../hooks/use-waitlist';
import WaitlistPriorityBadge from './waitlist-priority-badge';
import type { WaitlistRow } from '../types';
import { DATE_FORMAT } from '../../../lib/formatters';

interface WaitlistPickDialogProps {
  date: Dayjs | null;
  /** The schedule's provider filter — one provider narrows the queue to them. */
  providerUuids: string[];
  onClose: () => void;
  onPick: (entry: WaitlistRow, date: Dayjs) => void;
  /** Why the dialog opened on its own — e.g. a cancellation just freed a slot. */
  notice?: string;
}

/** Who could take this day, most pressing first; picking one opens the booking form on them. */
export default function WaitlistPickDialog({ date, providerUuids, onClose, onPick, notice }: WaitlistPickDialogProps) {
  const matches = useWaitlistMatches(date ? date.format('YYYY-MM-DD') : null, providerUuids);
  return (
    <CustomDialog open={Boolean(date)} onClose={onClose} title={`Waiting for ${date ? date.format(DATE_FORMAT) : ''}`} width={{ xs: '92vw', sm: 560 }}>
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
        {notice && (
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, px: 1.5, py: 1, mb: 0.5, borderRadius: '8px', fontSize: 13, color: palette.text.primary, backgroundColor: palette.warning['01'], border: `1px solid ${palette.warning['02']}` }}>
            <MaterialSymbol name="event" size={18} color={palette.warning['70']} />
            {notice}
          </Box>
        )}
        {matches.isLoading ? (
          Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} variant="rounded" height={56} sx={{ borderRadius: '10px' }} />)
        ) : matches.error ? (
          <Typography sx={{ color: palette.negative.main }}>{describeApiError(matches.error, 'Could not load the wait list.')}</Typography>
        ) : matches.rows.length === 0 ? (
          <Typography sx={{ fontSize: 14, color: palette.text.secondary }}>Nobody on the wait list can take this day.</Typography>
        ) : (
          matches.rows.map((row, index) => (
            <ButtonBase
              key={row.uuid}
              onClick={() => date && onPick(row, date)}
              sx={{
                display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 2, textAlign: 'left',
                p: 1.5, borderRadius: '10px', border: `1px solid ${palette.neutral['10']}`,
                '&:hover': { borderColor: palette.primary.main, backgroundColor: palette.primary['00'] },
              }}
            >
              <Box sx={{ minWidth: 0 }}>
                <Typography sx={{ fontSize: 14, fontWeight: 600, color: palette.text.primary }}>
                  {row.patient.name} <Box component="span" sx={{ fontWeight: 400, color: palette.text.secondary }}>· MRN {row.patient.mrn}</Box>
                </Typography>
                <Typography sx={{ fontSize: 12, color: palette.text.secondary }}>
                  {row.appointment_type?.name}{row.provider ? ` with ${row.provider.name}` : ''} · waiting {dayjs(row.created_at).fromNow(true)}
                </Typography>
              </Box>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexShrink: 0 }}>
                {/* The server orders urgent → soon → routine, then longest wait. */}
                {index === 0 && <SettingsToneChip tone="brand" label="Next in line" />}
                <WaitlistPriorityBadge priority={row.priority} />
              </Box>
            </ButtonBase>
          ))
        )}
        <Box sx={{ display: 'flex', justifyContent: 'flex-end', mt: 0.5 }}>
          <CustomButton variant="outline" size="sm" onClick={onClose}>Cancel</CustomButton>
        </Box>
      </Box>
    </CustomDialog>
  );
}
