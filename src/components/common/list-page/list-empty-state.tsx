import { Box, Typography } from '@mui/material';
import { palette } from '../../../theme/palette';
import MaterialSymbol, { type MaterialSymbolName } from '../material-symbol/material-symbol';
import { listEmptyStateSx, listEmptyTextSx, listEmptyTitleSx } from './list-page-styles';

export interface ListEmptyStateProps {
  icon: MaterialSymbolName;
  title: string;
  text: string;
}

/** What a `DataTable` shows when a list has nothing to list: icon, title, one line of why. */
export default function ListEmptyState({ icon, title, text }: ListEmptyStateProps) {
  return (
    <Box sx={listEmptyStateSx}>
      <MaterialSymbol name={icon} size={32} color={palette.neutral['40']} />
      <Typography sx={listEmptyTitleSx}>{title}</Typography>
      <Typography sx={listEmptyTextSx}>{text}</Typography>
    </Box>
  );
}
