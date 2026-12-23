import { Box } from '@mui/material';
import { CardSkeleton } from '../../../../components/common';

/**
 * What the location page shows while the record is being fetched.
 *
 * Shaped like the form rather than a spinner or a line of text: this form is
 * two columns of cards, and anything smaller makes the page jump when the real
 * one arrives. The card counts match the form's own — four panels on the left,
 * seven on the right — so the scrollbar starts the length it will end up.
 */
export default function LocationFormSkeleton() {
  return (
    <Box
      aria-busy
      aria-label="Loading location"
      sx={{
        display: 'grid',
        gridTemplateColumns: { xs: '1fr', lg: 'repeat(2, minmax(0, 1fr))' },
        gap: 2,
        height: '100%',
        overflowY: 'auto',
      }}
    >
      {/* Card counts match the form's own panels — three on the left, seven on
          the right — so the page does not shift when the real form lands. */}
      <Box>
        {[6, 3, 4].map((fields, index) => (
          <CardSkeleton key={index} fields={fields} />
        ))}
      </Box>
      <Box>
        {[2, 1, 2, 3, 11, 3, 2].map((fields, index) => (
          <CardSkeleton key={index} fields={fields} />
        ))}
      </Box>
    </Box>
  );
}
