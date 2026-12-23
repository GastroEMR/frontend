import { Box } from '@mui/material';
import CheckIcon from '@mui/icons-material/Check';
import { readableTextOn } from '../../../lib/color';
import { palette } from '../../../theme/palette';

export interface ColorSwatchGridProps {
  /** The currently picked colour, `#rrggbb` (case-insensitive). */
  value: string;
  onChange: (hex: string) => void;
}

/**
 * The ready-made colours, as a grid.
 *
 * Column = hue, row = lightness, so "a darker version of that green" is directly
 * below the one you started from.
 *
 * Used on its own where the choice is only ever one of these (a patient flag),
 * and as the top half of `ColorPicker` where a custom hex is also allowed.
 */
export default function ColorSwatchGrid({ value, onChange }: ColorSwatchGridProps) {
  const current = value.toLowerCase();

  return (
    <Box sx={{ display: 'grid', gap: 0.5 }}>
      {palette.swatchGrid.map((row, rowIndex) => (
        <Box key={rowIndex} sx={{ display: 'grid', gridTemplateColumns: 'repeat(8, 1fr)', gap: 0.5 }}>
          {row.map((swatch) => {
            const isSelected = swatch.toLowerCase() === current;

            return (
              <Box
                key={swatch}
                component="button"
                type="button"
                onClick={() => onChange(swatch)}
                aria-label={swatch}
                aria-pressed={isSelected}
                sx={{
                  height: 26,
                  p: 0,
                  cursor: 'pointer',
                  borderRadius: '5px',
                  backgroundColor: swatch,
                  border: `1px solid ${isSelected ? palette.text.primary : 'rgba(0, 0, 0, 0.12)'}`,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  outlineOffset: '1px',
                  '&:hover': { transform: 'scale(1.08)' },
                  transition: 'transform 90ms ease',
                }}
              >
                {/* A tick as well as the ring: in a grid made entirely of
                    colours, a colour difference is the one cue a colour-blind
                    user cannot rely on. */}
                {isSelected && <CheckIcon sx={{ fontSize: 14, color: readableTextOn(swatch) }} />}
              </Box>
            );
          })}
        </Box>
      ))}
    </Box>
  );
}
