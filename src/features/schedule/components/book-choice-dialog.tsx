import { Box, ButtonBase, Typography } from '@mui/material';
import type { Dayjs } from '../../../lib/dayjs';
import { CustomButton, CustomDialog } from '../../../components/common';
import { palette } from '../../../theme/palette';
import PermissionGate from '../../auth/components/permission-gate';
import { DATE_FORMAT } from '../../../lib/formatters';

interface BookChoiceDialogProps {
  date: Dayjs | null;
  onClose: () => void;
  onNew: (date: Dayjs) => void;
  onFromWaitlist: (date: Dayjs) => void;
  onOpenDay: (date: Dayjs) => void;
}

const OPTIONS = [
  { key: 'new', title: 'New appointment', text: 'Book a patient who is not waiting for a slot.', permission: 'schedule.book_appointment' },
  { key: 'wait', title: 'Select from wait list', text: 'Offer this day to someone already waiting.', permission: 'schedule.book_from_waitlist' },
  { key: 'open', title: 'Just open this day', text: 'Look at the day without booking anything.', permission: null },
] as const;

/**
 * Picking a day on the calendar asks what for (design): a free slot is the one
 * moment the wait list is worth anything, so the schedule asks rather than
 * making the desk remember there is a list on another tab.
 */
export default function BookChoiceDialog({ date, onClose, onNew, onFromWaitlist, onOpenDay }: BookChoiceDialogProps) {
  const handlers = { new: onNew, wait: onFromWaitlist, open: onOpenDay };
  return (
    <CustomDialog open={Boolean(date)} onClose={onClose} title={date ? date.format(`dddd, ${DATE_FORMAT}`) : ''} width={{ xs: '92vw', sm: 440 }}>
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.25 }}>
        {OPTIONS.map((option) => {
          const choice = (
            <ButtonBase
              key={option.key}
              onClick={() => date && handlers[option.key](date)}
              sx={{
                display: 'block',
                width: '100%',
                textAlign: 'left',
                p: 1.5,
                borderRadius: '10px',
                border: `1px solid ${palette.neutral['10']}`,
                '&:hover': { borderColor: palette.primary.main, backgroundColor: palette.primary['00'] },
                '&.Mui-disabled': { opacity: 0.5 },
              }}
            >
              <Typography sx={{ fontSize: 14, fontWeight: 600, color: palette.text.primary }}>{option.title}</Typography>
              <Typography sx={{ fontSize: 12, color: palette.text.secondary }}>{option.text}</Typography>
            </ButtonBase>
          );
          return option.permission ? <PermissionGate key={option.key} permission={option.permission}>{choice}</PermissionGate> : choice;
        })}
        <Box sx={{ display: 'flex', justifyContent: 'flex-end', mt: 0.5 }}>
          <CustomButton variant="outline" size="sm" onClick={onClose}>Cancel</CustomButton>
        </Box>
      </Box>
    </CustomDialog>
  );
}
