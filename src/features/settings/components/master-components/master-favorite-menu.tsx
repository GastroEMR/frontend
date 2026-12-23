import StarIcon from '@mui/icons-material/Star';
import StarBorderIcon from '@mui/icons-material/StarBorder';
import type { ActionMenuItem } from '../../../../components/common/action-menu';
import type { DataTableColumn } from '../../../../components/common';
import { FavoriteToggle } from './master-favorite';

/**
 * The star on every Master tab — the kebab item, and the mark it leaves.
 *
 * ONE PLACE FOR SEVEN TABLES. Each master table builds its own kebab, and a
 * "Mark as favourite" row written seven times is seven labels, seven icons and
 * seven chances for one of them to say "favorite" while the rest say
 * "favourite". This is the row, once; each table spreads it into its `items`.
 *
 * PRACTICE-WIDE, NOT PER USER. The flag lives on the record (`is_favorite`),
 * so marking a payer marks it for everyone at the desk — which is the point:
 * a favourite is "the one we reach for", and the desk is several people
 * sharing one screen.
 */
export function favoriteMenuItem(isFavorite: boolean, onToggle: () => void): ActionMenuItem {
  return isFavorite
    ? { label: 'Remove from favourites', icon: <StarIcon />, onClick: onToggle }
    : { label: 'Mark as favourite', icon: <StarBorderIcon />, onClick: onToggle };
}

/** The narrow first column each master table spreads in ahead of its name/code. */
export function favoriteColumn<T>(
  isFavorite: (row: T) => boolean,
  onToggle: (row: T) => void,
): DataTableColumn<T> {
  return {
    id: 'favorite',
    label: '',
    width: 48,
    align: 'center',
    // `!important` to outrank DataTable's 16px body padding: with it a 48px
    // column left 16px for the 32px star, and the fixed layout's ellipsis
    // drew a stray "…" beside it.
    cellSx: { px: '4px !important' },
    render: (row) => <FavoriteToggle isFavorite={isFavorite(row)} onToggle={() => onToggle(row)} />,
  };
}
