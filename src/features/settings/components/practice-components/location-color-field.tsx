import { useState } from 'react';
import { Box, ButtonBase, Popover, Typography } from '@mui/material';
import KeyboardArrowDownIcon from '@mui/icons-material/KeyboardArrowDown';
import { ColorPicker } from '../../../../components/common';
import { palette } from '../../../../theme/palette';
import { LOCATION_COLOR_OPTIONS } from '../../constants/practice-constants/location-constants';

export interface LocationColorFieldProps {
  value: string;
  onChange: (hex: string) => void;
}

/** A new location opens on a colour, not on nothing — one fewer decision. */
const DEFAULT_COLOR = LOCATION_COLOR_OPTIONS[0];

/**
 * The location's colour: a row of the usual choices, and the full picker behind
 * a control for anything else.
 *
 * Not the plain select the design shows. A dropdown listing colours by name
 * makes you open it to find out what you picked, and the value here *is* the
 * colour — it is what the location looks like on a schedule.
 */
export default function LocationColorField({ value, onChange }: LocationColorFieldProps) {
  /*
   * The anchor is held in state rather than a ref: `Popover` reads it while this
   * component renders, and a ref read during render is both a stale-value hazard
   * and against the repo's lint.
   */
  const [anchorEl, setAnchorEl] = useState<HTMLElement | null>(null);

  return (
    <Box>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 0.75 }}>
        {/* The shortlist, one click each. Most locations want one of these. */}
        {LOCATION_COLOR_OPTIONS.slice(0, 8).map((swatch) => {
          const isSelected = swatch.toLowerCase() === value.toLowerCase();

          return (
            <ButtonBase
              key={swatch}
              onClick={() => onChange(swatch)}
              aria-label={swatch}
              aria-pressed={isSelected}
              sx={{
                width: 28,
                height: 28,
                borderRadius: '6px',
                backgroundColor: swatch,
                boxShadow: isSelected
                  ? `0 0 0 2px ${palette.background.default}, 0 0 0 4px ${palette.primary.main}`
                  : 'inset 0 0 0 1px rgba(0, 0, 0, 0.12)',
                '&.Mui-focusVisible': {
                  outline: `2px solid ${palette.text.primary}`,
                  outlineOffset: '2px',
                },
              }}
            />
          );
        })}

        {/* Anything else. Opens the same picker the appointment statuses use. */}
        <ButtonBase
          onClick={(event) => setAnchorEl(event.currentTarget)}
          aria-label="More colours"
          sx={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 0.5,
            height: 28,
            px: 1,
            borderRadius: '6px',
            fontSize: 12,
            color: palette.text.secondary,
            border: `1px solid ${palette.neutral['10']}`,
            '&:hover': { borderColor: palette.neutral['20'] },
            '&.Mui-focusVisible': {
              outline: `2px solid ${palette.primary.main}`,
              outlineOffset: '-2px',
            },
          }}
        >
          <Box
            sx={{
              width: 14,
              height: 14,
              borderRadius: '3px',
              backgroundColor: value || palette.neutral['10'],
              boxShadow: 'inset 0 0 0 1px rgba(0, 0, 0, 0.12)',
            }}
          />
          More
          <KeyboardArrowDownIcon sx={{ fontSize: 16 }} />
        </ButtonBase>
      </Box>

      <Typography sx={{ mt: 0.75, fontSize: 12, color: palette.text.secondary }}>
        {value ? `Selected ${value}` : 'No colour chosen yet.'}
      </Typography>

      <Popover
        open={anchorEl !== null}
        anchorEl={anchorEl}
        onClose={() => setAnchorEl(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'left' }}
        transformOrigin={{ vertical: 'top', horizontal: 'left' }}
        slotProps={{ paper: { sx: { mt: 1, borderRadius: '10px' } } }}
      >
        <Box sx={{ width: 300, maxWidth: 'calc(100vw - 32px)' }}>
          {/* Keyed by the open state: the picker seeds its hue from `value` at
              mount and does not watch it afterwards, so it has to remount each
              time it is opened to reflect a swatch picked in the meantime. */}
          <ColorPicker
            key={anchorEl ? 'open' : 'closed'}
            value={value || DEFAULT_COLOR}
            onChange={onChange}
          />
        </Box>
      </Popover>
    </Box>
  );
}
