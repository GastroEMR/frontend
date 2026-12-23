import { Box, Skeleton } from '@mui/material';
import { palette } from '../../../theme/palette';

/** One card: a heading rule and a few field-shaped blanks. */
export function CardSkeleton({ fields }: { fields: number }) {
  return (
    <Box
      sx={{
        mb: 2,
        p: 2,
        borderRadius: '10px',
        border: `1px solid ${palette.neutral['10']}`,
        backgroundColor: palette.background.default,
      }}
    >
      <Skeleton variant="text" width="40%" height={22} sx={{ mb: 1.5 }} />
      {Array.from({ length: fields }).map((_, index) => (
        <Box key={index} sx={{ mb: 1.5 }}>
          <Skeleton variant="text" width="30%" height={14} />
          <Skeleton variant="rounded" height={40} />
        </Box>
      ))}
    </Box>
  );
}
