import { useState } from 'react';
import { Box, ButtonBase, Popover, Typography } from '@mui/material';
import KeyboardArrowDownIcon from '@mui/icons-material/KeyboardArrowDown';
import { palette } from '../../../theme/palette';
import ColorSwatchGrid from './color-swatch-grid';

export interface SwatchButtonProps {
  /** Current hex. */
  value: string;
  onChange: (hex: string) => void;
  /** Print the hex beside the swatch. */
  showHex?: boolean;
  'aria-label'?: string;
}

/**
 * A colour field: the current swatch as a button, the basic-colours grid in a
 * popover under it. One control for every form that picks a colour — the
 * appointment type, the appointment status and the patient flag all had a
 * copy of these forty lines.
 *
 * The popover sits above `CustomDrawer`, which lifts itself past MUI's
 * popover layer; a plain page host is unaffected by the higher z-index.
 */
export default function SwatchButton({
  value,
  onChange,
  showHex = false,
  'aria-label': ariaLabel = 'Choose a colour',
}: SwatchButtonProps) {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);

  return (
    <>
      <ButtonBase
        aria-label={ariaLabel}
        onClick={(event) => setAnchor(event.currentTarget)}
        sx={{
          display: 'flex',
          alignItems: 'center',
          gap: 0.75,
          px: 1,
          height: 40,
          borderRadius: '8px',
          border: `1px solid ${palette.neutral['10']}`,
          backgroundColor: palette.background.default,
        }}
      >
        <Box
          sx={{
            width: 30,
            height: 22,
            borderRadius: '5px',
            backgroundColor: value,
            boxShadow: 'inset 0 0 0 1px rgba(0, 0, 0, 0.08)',
          }}
        />
        {showHex && (
          <Typography sx={{ fontSize: 12, fontFamily: 'monospace', color: palette.text.secondary }}>
            {value}
          </Typography>
        )}
        <KeyboardArrowDownIcon sx={{ fontSize: 18, color: palette.text.secondary }} />
      </ButtonBase>
      <Popover
        open={anchor !== null}
        anchorEl={anchor}
        onClose={() => setAnchor(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'left' }}
        sx={{ zIndex: (theme) => theme.zIndex.drawer + 201 }}
        slotProps={{ paper: { sx: { p: 1.5, width: 300, maxWidth: 'calc(100vw - 32px)' } } }}
      >
        <Typography sx={{ mb: 1, fontSize: 13, fontWeight: 500, color: palette.text.primary }}>
          Basic Colours
        </Typography>
        <ColorSwatchGrid
          value={value}
          onChange={(hex) => {
            onChange(hex);
            setAnchor(null);
          }}
        />
      </Popover>
    </>
  );
}
