import { IconButton, Tooltip } from '@mui/material';
import StarIcon from '@mui/icons-material/Star';
import StarBorderIcon from '@mui/icons-material/StarBorder';
import { palette } from '../../../../theme/palette';

/**
 * The star at the left edge of every Master table — one click flips it.
 *
 * Filled when the row is a favourite, hollow when it is not, so the column
 * doubles as the mark and the control; the kebab carries the same action for
 * anyone who reaches for the menu first.
 */
export function FavoriteToggle({ isFavorite, onToggle }: { isFavorite: boolean; onToggle: () => void }) {
  return (
    <Tooltip title={isFavorite ? 'Remove from favourites' : 'Mark as favourite'}>
      <IconButton
        size="small"
        aria-label={isFavorite ? 'Remove from favourites' : 'Mark as favourite'}
        aria-pressed={isFavorite}
        onClick={onToggle}
        sx={{
          p: 0.5,
          color: isFavorite ? palette.warning['50'] : palette.text.disabled,
          '& .MuiSvgIcon-root': { fontSize: 24 },
        }}
      >
        {isFavorite ? <StarIcon /> : <StarBorderIcon />}
      </IconButton>
    </Tooltip>
  );
}
