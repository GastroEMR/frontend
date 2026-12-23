import { Box, Typography } from '@mui/material';
import { filterGroupSx, filterGroupTitleSx } from './list-page-styles';

/**
 * One group of options under a small heading, inside a Filters popover.
 *
 * Shared because the leads panel and the time report's are the same panel:
 * headed groups over a scrolling body, Clear and Done pinned underneath.
 */
export default function FilterGroup({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <Box sx={filterGroupSx}>
      <Typography sx={filterGroupTitleSx}>{title}</Typography>
      {children}
    </Box>
  );
}
