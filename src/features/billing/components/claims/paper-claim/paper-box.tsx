import type { ReactNode } from 'react';
import { Box } from '@mui/material';
import { paperBoxSx, paperLabelSx, paperValueSx } from './paper-claim-styles';

/** One numbered box of a paper claim: its locator number and label over the value. */
export default function PaperBox({ num, label, span = 4, children }: {
  num: string;
  label: string;
  /** Columns of the twelve the box spans. */
  span?: number;
  children?: ReactNode;
}) {
  return (
    <Box sx={{ ...paperBoxSx, gridColumn: `span ${span}` }}>
      <Box sx={paperLabelSx}>{num}. {label}</Box>
      <Box sx={paperValueSx}>{children}</Box>
    </Box>
  );
}
