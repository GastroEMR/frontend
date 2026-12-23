import type { ReactNode } from 'react';
import { Box, Typography } from '@mui/material';
import { palette } from '../../../../theme/palette';

/**
 * The pieces the Profile view is assembled from.
 *
 * Kept together because they are only meaningful as a set: the whole read view
 * is label/value pairs on a card, and defining the pair in one place is what
 * keeps the three cards on the same grid.
 */

/** A white card with a heading — one per section of the profile. */
export function PracticeCard({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <Box
      sx={{
        p: { xs: 2, sm: 2.5 },
        borderRadius: '12px',
        border: `1px solid ${palette.neutral['10']}`,
        backgroundColor: palette.background.default,
      }}
    >
      {title && (
        <Typography
          component="h2"
          sx={{ mb: 2, fontSize: 15, fontWeight: 600, color: palette.text.primary }}
        >
          {title}
        </Typography>
      )}
      {children}
    </Box>
  );
}

/**
 * One label/value pair.
 *
 * An absent value renders a muted em dash rather than nothing: half these fields
 * legitimately do not apply to one entity or the other — a clinic has no CMS
 * certification number, an ASC has no CLIA — and a blank row reads as a
 * rendering fault rather than as "not applicable here".
 */
export function PracticeField({ label, children }: { label: string; children?: ReactNode }) {
  const isEmpty = children === undefined || children === null || children === '';

  return (
    <Box
      sx={{
        display: 'grid',
        // The label column is fixed so values line up down a card; below `sm`
        // the pair stacks, where a 160px label would leave no room for the value.
        gridTemplateColumns: { xs: '1fr', sm: '170px minmax(0, 1fr)' },
        gap: { xs: 0.25, sm: 2 },
        py: 0.875,
        alignItems: 'baseline',
      }}
    >
      <Typography sx={{ fontSize: 13, color: palette.text.secondary, lineHeight: 1.6 }}>
        {label}
      </Typography>
      <Box sx={{ minWidth: 0, fontSize: 14, color: palette.text.primary, lineHeight: 1.6 }}>
        {isEmpty ? (
          <Box component="span" sx={{ color: palette.text.disabled }}>
            —
          </Box>
        ) : (
          children
        )}
      </Box>
    </Box>
  );
}

/** A pale pill for a single classifying word — the practice's specialty. */
export function PracticeChip({ label }: { label: string }) {
  return (
    <Box
      component="span"
      sx={{
        display: 'inline-flex',
        px: 1,
        py: 0.25,
        borderRadius: '999px',
        fontSize: 12,
        fontWeight: 500,
        lineHeight: 1.5,
        color: palette.informative['50'],
        backgroundColor: palette.informative['05'],
        border: `1px solid ${palette.informative['40']}33`,
      }}
    >
      {label}
    </Box>
  );
}
