import { Box, Skeleton } from '@mui/material';
import { palette } from '../../../../theme/palette';
import { CardSkeleton } from '../../../../components/common';

/**
 * What the Profile tab shows while the entities are being fetched.
 *
 * Shaped like the tab rather than a spinner: the switcher's two cards, then the
 * summary column beside the two detail cards. Anything smaller makes the page
 * jump when the real one lands.
 */
export default function PracticeProfileSkeleton() {
  return (
    <Box aria-busy aria-label="Loading practice profile" sx={{ px: 0.25 }}>
      {/* The entity switcher: one card per entity, at the width the real ones sit at. */}
      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1.5, mb: 2 }}>
        {[0, 1].map((index) => (
          <Skeleton
            key={index}
            variant="rounded"
            width={172}
            height={58}
            sx={{ borderRadius: '10px', backgroundColor: palette.neutral['05'] }}
          />
        ))}
      </Box>

      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: { xs: '1fr', md: '320px minmax(0, 1fr)' },
          gap: 2,
          alignItems: 'start',
        }}
      >
        <CardSkeleton fields={5} />

        <Box sx={{ minWidth: 0 }}>
          <CardSkeleton fields={6} />
          <CardSkeleton fields={6} />
        </Box>
      </Box>
    </Box>
  );
}
