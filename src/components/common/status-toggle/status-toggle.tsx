import { useState } from 'react';
import { Box, Switch, Typography } from '@mui/material';
import ConfirmationPopUp from '../confirmation-pop-up/confirmation-pop-up';
import { palette } from '../../../theme/palette';

export interface StatusToggleProps {
  /**
   * A boolean, not a status string. Every caller spells its own column out —
   * settings rows are `'active' | 'inactive'`, a patient chart is `'Active' |
   * 'Inactive' | 'Archived'` — and a shared component that knew about either
   * enum would have to import a feature's types, which is the thing that kept
   * this file out of `common` in the first place.
   */
  isActive: boolean;
  /** Names the record the switch belongs to, for screen readers. */
  recordLabel: string;
  /** True while this row's update is in flight. */
  isPending?: boolean;
  onToggle: () => void;
}

/** Track and thumb geometry, kept in one place so the travel distance stays in step. */
const TRACK_WIDTH = 36;
const TRACK_HEIGHT = 20;
const THUMB_SIZE = 16;
const THUMB_INSET = (TRACK_HEIGHT - THUMB_SIZE) / 2;

/**
 * Active / inactive switch for a master row, with the state spelled out beside
 * it.
 *
 * The word stays because a switch alone encodes state in position and colour
 * only — fine to operate, poor to scan down a column of ten rows, and invisible
 * to anyone who cannot separate the two track colours. It is plain text rather
 * than the status pill used elsewhere: a chip beside a control reads as a second
 * thing to click.
 *
 * Lived at the settings root until the patient directory needed one too. That
 * was the bar this file set for itself — "the shape should be settled by a
 * second *feature* needing one, not guessed here" — and Patients is that
 * second feature, so it moved here and `status` became `isActive`.
 *
 * It renders a switch and nothing else. Which values of a caller's status
 * column are togglable at all is the caller's rule: the patient directory
 * shows a chip rather than a switch for a deceased chart, because that is not
 * one end of a two-position control.
 */
export default function StatusToggle({
  isActive,
  recordLabel,
  isPending = false,
  onToggle,
}: StatusToggleProps) {
  // Deactivating is asked about; reactivating is not. Switching a record off
  // takes it out of every picker that offers it, and the row gives no warning
  // of that — turning one back on undoes itself with a second click.
  const [isConfirming, setIsConfirming] = useState(false);

  return (
    <Box sx={{ display: 'inline-flex', alignItems: 'center', gap: 1 }}>
      <Switch
        checked={isActive}
        // Held during the request so an impatient second click cannot queue a
        // contradictory update against the row.
        disabled={isPending}
        onChange={() => (isActive ? setIsConfirming(true) : onToggle())}
        // The ripple fights the small track — it washes over the whole control
        // at this size instead of reading as a press.
        disableRipple
        // The row is a table cell with no visible label of its own, so the code
        // has to travel with the control.
        inputProps={{ 'aria-label': `Mark ${recordLabel} ${isActive ? 'inactive' : 'active'}` }}
        sx={{
          width: TRACK_WIDTH,
          height: TRACK_HEIGHT,
          padding: 0,
          display: 'flex',
          flexShrink: 0,
          opacity: isPending ? 0.6 : 1,
          transition: 'opacity 150ms ease',

          '& .MuiSwitch-switchBase': {
            padding: `${THUMB_INSET}px`,
            color: palette.solid.white,
            '&.Mui-checked': {
              // Travel is the track minus the thumb and both insets, so the
              // thumb lands flush against the far edge rather than near it.
              transform: `translateX(${TRACK_WIDTH - THUMB_SIZE - THUMB_INSET * 2}px)`,
              color: palette.solid.white,
              '& + .MuiSwitch-track': {
                backgroundColor: palette.primary.main,
                opacity: 1,
              },
              '&:hover + .MuiSwitch-track': { backgroundColor: palette.primary['60'] },
            },
            '&:hover + .MuiSwitch-track': { backgroundColor: palette.neutral['40'] },
            // The control is smaller than a default focus ring, so the ring goes
            // around the track rather than the hit area.
            '&.Mui-focusVisible + .MuiSwitch-track': {
              boxShadow: `0 0 0 3px ${palette.primary['10']}`,
            },
            '&.Mui-disabled + .MuiSwitch-track': { opacity: 1 },
          },

          '& .MuiSwitch-thumb': {
            width: THUMB_SIZE,
            height: THUMB_SIZE,
            boxShadow: '0 1px 2px rgba(16, 24, 40, 0.16)',
          },

          '& .MuiSwitch-track': {
            borderRadius: TRACK_HEIGHT / 2,
            backgroundColor: palette.neutral['30'],
            opacity: 1,
            transition: 'background-color 180ms ease, box-shadow 150ms ease',
          },
        }}
      />

      <Typography
        sx={{
          fontSize: 13,
          fontWeight: 500,
          whiteSpace: 'nowrap',
          color: isActive ? palette.primary['80'] : palette.text.secondary,
        }}
      >
        {isActive ? 'Active' : 'Inactive'}
      </Typography>

      <ConfirmationPopUp
        open={isConfirming}
        onClose={() => setIsConfirming(false)}
        onConfirm={() => {
          setIsConfirming(false);
          onToggle();
        }}
        title={`Mark ${recordLabel} Inactive?`}
        message={`Are you sure you want to mark ${recordLabel} inactive? It is removed from every picker that offers it.`}
        confirmLabel="Mark Inactive"
      />
    </Box>
  );
}
