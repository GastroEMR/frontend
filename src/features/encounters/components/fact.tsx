import { Box, Typography } from '@mui/material';
import { palette } from '../../../theme/palette';

/** A read-only label over its value (the check-out's patient overview, a filed note's details) — one size everywhere. */
export default function Fact({ label, value }: { label: string; value: string | null | undefined }) {
  return (
    <Box sx={{ minWidth: 0 }}>
      <Typography sx={{ fontSize: 12, color: palette.text.secondary }}>{label}</Typography>
      <Typography sx={{ fontSize: 14, fontWeight: 600, color: palette.text.primary, overflowWrap: 'anywhere' }}>{value || '—'}</Typography>
    </Box>
  );
}
