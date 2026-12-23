import { useState } from 'react';
import { Box, Menu, MenuItem } from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import CalendarTodayOutlinedIcon from '@mui/icons-material/CalendarTodayOutlined';
import KeyboardArrowDownIcon from '@mui/icons-material/KeyboardArrowDown';
import PlayArrowOutlinedIcon from '@mui/icons-material/PlayArrowOutlined';
import { CustomButton, actionMenuPaperSx } from '../../../components/common';
import { palette } from '../../../theme/palette';
import PermissionGate from '../../auth/components/permission-gate';

/** The two ways to book — a slot, or a walk-in now — behind one button. The Scheduler's and the chart's. */
export default function BookAppointmentMenu({
  label,
  size,
  disabled,
  fullWidth,
  onNew,
  onInstant,
}: {
  label: string;
  size?: 'sm';
  disabled?: boolean;
  fullWidth?: boolean;
  onNew: () => void;
  onInstant: () => void;
}) {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const pick = (action: () => void) => () => {
    setAnchor(null);
    action();
  };
  const iconSize = size === 'sm' ? 16 : 18;
  return (
    <>
      <PermissionGate permission="schedule.book_appointment">
        <CustomButton
          variant="primary"
          size={size}
          disabled={disabled}
          fullWidth={fullWidth}
          icon={<AddIcon sx={{ fontSize: iconSize }} />}
          onClick={(event) => setAnchor(event.currentTarget)}
          aria-haspopup="menu"
        >
          <Box component="span" sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5 }}>
            {label}
            <KeyboardArrowDownIcon sx={{ fontSize: iconSize }} />
          </Box>
        </CustomButton>
      </PermissionGate>
      <Menu
        open={anchor !== null}
        anchorEl={anchor}
        onClose={() => setAnchor(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        transformOrigin={{ vertical: 'top', horizontal: 'right' }}
        slotProps={{ paper: { sx: actionMenuPaperSx } }}
      >
        <MenuItem onClick={pick(onNew)}>
          <CalendarTodayOutlinedIcon sx={{ fontSize: 18, color: palette.text.secondary }} />
          New Appointment
        </MenuItem>
        <MenuItem onClick={pick(onInstant)}>
          <PlayArrowOutlinedIcon sx={{ fontSize: 18, color: palette.text.secondary }} />
          Instant Appointment
        </MenuItem>
      </Menu>
    </>
  );
}
