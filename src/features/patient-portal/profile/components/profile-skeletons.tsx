import { Box, Skeleton } from '@mui/material';
import { palette } from '../../../../theme/palette';

/**
 * Loading placeholders shaped like the content that replaces them.
 *
 * Shaped, not generic: a skeleton whose blocks sit where the real rows will
 * sit means the page does not jump when data lands, and the eye has already
 * found the columns before it can read them. A single centred spinner tells
 * the reader nothing about what is coming and then rearranges the screen.
 *
 * `Skeleton` is MUI's, wrapped here only so the three tabs cannot drift into
 * three different loading states.
 */

const card = {
  backgroundColor: palette.solid.white,
  border: `1px solid ${palette.neutral['10']}`,
  borderRadius: 2,
  p: { xs: 2, md: 3 },
};

/** One `label / value` pair. */
function FieldSkeleton() {
  return (
    <Box
      sx={{
        display: 'grid',
        gridTemplateColumns: { xs: '1fr', sm: 'minmax(120px, 150px) 1fr' },
        gap: { xs: 0.25, sm: 2 },
      }}
    >
      <Skeleton variant="text" width="60%" height={18} />
      <Skeleton variant="text" width="75%" height={20} />
    </Box>
  );
}

export function ProfileDetailsSkeleton() {
  return (
    <Box sx={card}>
      <Skeleton variant="text" width={160} height={28} sx={{ mb: 2.5 }} />

      <Box sx={{ display: 'flex', gap: { xs: 2, md: 4 }, flexWrap: { xs: 'wrap', sm: 'nowrap' } }}>
        <Skeleton
          variant="rounded"
          sx={{ flexShrink: 0, width: { xs: 96, sm: 150 }, height: { xs: 96, sm: 150 } }}
        />
        <Box
          sx={{
            flex: 1,
            display: 'grid',
            gridTemplateColumns: { xs: '1fr', md: 'repeat(2, minmax(0, 1fr))' },
            columnGap: 4,
            rowGap: 1.5,
          }}
        >
          {/* Ten, because the real grid has ten. */}
          {Array.from({ length: 10 }, (_, index) => (
            <FieldSkeleton key={index} />
          ))}
        </Box>
      </Box>

      <Box sx={{ mt: 3, pt: 3, borderTop: `1px solid ${palette.neutral['10']}` }}>
        <Skeleton variant="text" width={220} height={28} sx={{ mb: 2 }} />
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: { xs: '1fr', md: 'repeat(3, minmax(0, 1fr))' },
            columnGap: 4,
            rowGap: 1.5,
          }}
        >
          {Array.from({ length: 4 }, (_, index) => (
            <FieldSkeleton key={index} />
          ))}
        </Box>
      </Box>
    </Box>
  );
}

export function InsuranceSkeleton() {
  return (
    <Box sx={{ display: 'grid', gap: 2 }}>
      {/* Two cards: most patients have a primary and a secondary, and guessing
          low would make the page grow when the second arrives. */}
      {Array.from({ length: 2 }, (_, cardIndex) => (
        <Box key={cardIndex} sx={card}>
          <Skeleton variant="text" width={200} height={26} sx={{ mb: 2.5 }} />
          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: {
                xs: '1fr',
                sm: 'repeat(2, minmax(0, 1fr))',
                lg: 'repeat(4, minmax(0, 1fr))',
              },
              columnGap: 3,
              rowGap: 1.5,
            }}
          >
            {Array.from({ length: 4 }, (_, index) => (
              <FieldSkeleton key={index} />
            ))}
          </Box>
          <Box
            sx={{
              mt: 3,
              display: 'grid',
              gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, minmax(0, 280px))' },
              gap: 2,
            }}
          >
            <Skeleton variant="rounded" height={180} />
            <Skeleton variant="rounded" height={180} />
          </Box>
        </Box>
      ))}
    </Box>
  );
}

export function CardTableSkeleton() {
  return (
    <Box sx={{ ...card, p: 0, overflow: 'hidden' }}>
      {Array.from({ length: 5 }, (_, index) => (
        <Box
          key={index}
          sx={{
            display: 'flex',
            alignItems: 'center',
            gap: 2,
            px: 2,
            py: 1.75,
            borderBottom: `1px solid ${palette.neutral['10']}`,
            '&:last-of-type': { borderBottom: 'none' },
          }}
        >
          <Skeleton variant="rounded" width={36} height={18} />
          <Skeleton variant="text" width={180} height={20} />
          <Skeleton variant="text" width={70} height={20} sx={{ ml: 'auto' }} />
          <Skeleton variant="rounded" width={70} height={22} />
        </Box>
      ))}
    </Box>
  );
}
