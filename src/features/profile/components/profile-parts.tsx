import type { ReactNode } from 'react';
import { Box, Typography } from '@mui/material';
import { palette } from '../../../theme/palette';

/**
 * One small label with its value under it.
 *
 * An absent value prints a muted em dash rather than nothing — most of these
 * fields legitimately do not apply to everyone, and a blank space reads as a
 * rendering fault rather than as "not recorded".
 */
export function Fact({ label, value }: { label: string; value?: ReactNode }) {
  const isEmpty = value === undefined || value === null || value === '';

  return (
    <Box sx={{ minWidth: 0 }}>
      <Typography sx={{ fontSize: 12, color: palette.text.secondary }}>{label}</Typography>
      <Box
        sx={{
          mt: 0.25,
          fontSize: 14,
          color: palette.text.primary,
          lineHeight: 1.5,
          // Long values here are addresses and emails, which have no spaces to
          // break at and would otherwise push their column open.
          overflowWrap: 'anywhere',
        }}
      >
        {isEmpty ? (
          <Box component="span" sx={{ color: palette.text.disabled }}>
            —
          </Box>
        ) : (
          value
        )}
      </Box>
    </Box>
  );
}

/** The grid `Fact`s sit on: dense on a desktop, two-up on a phone. */
export function FactGrid({ children }: { children: ReactNode }) {
  return (
    <Box
      sx={{
        display: 'grid',
        gridTemplateColumns: {
          xs: 'repeat(2, minmax(0, 1fr))',
          md: 'repeat(3, minmax(0, 1fr))',
          lg: 'repeat(5, minmax(0, 1fr))',
        },
        gap: 2,
      }}
    >
      {children}
    </Box>
  );
}

/** A grey pill label with its value beside it — the shape every labelled list uses. */
export function TaggedRow({ tag, children }: { tag: string; children: ReactNode }) {
  return (
    <Box sx={{ display: 'flex', alignItems: 'baseline', gap: 2, py: 0.5 }}>
      <Box
        component="span"
        sx={{
          minWidth: 88,
          flexShrink: 0,
          px: 1,
          py: 0.25,
          borderRadius: '4px',
          fontSize: 12,
          textAlign: 'center',
          color: palette.text.secondary,
          backgroundColor: palette.neutral['05'],
        }}
      >
        {tag}
      </Box>
      <Box
        sx={{
          minWidth: 0,
          fontSize: 14,
          color: palette.text.primary,
          lineHeight: 1.6,
          overflowWrap: 'anywhere',
        }}
      >
        {children}
      </Box>
    </Box>
  );
}

/** What a list card shows when the person has none of that kind of row. */
export function NoneYet({ label }: { label: string }) {
  return <Typography sx={{ fontSize: 14, color: palette.text.disabled }}>{label}</Typography>;
}
