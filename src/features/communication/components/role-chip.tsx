import { Typography } from '@mui/material';
import { palette } from '../../../theme/palette';

/** Small pill after a name — a person's role, or the group's Admin marker. */
export default function RoleChip({ label, tone = 'primary' }: { label: string; tone?: 'primary' | 'muted' }) {
  const primary = tone === 'primary';
  return (
    <Typography
      component="span"
      sx={{
        display: 'inline-flex',
        px: 1,
        py: 0.25,
        borderRadius: '999px',
        fontSize: 11,
        fontWeight: 600,
        whiteSpace: 'nowrap',
        color: primary ? palette.primary.main : palette.text.secondary,
        backgroundColor: primary ? palette.primary['00'] : palette.neutral['05'],
      }}
    >
      {label}
    </Typography>
  );
}
