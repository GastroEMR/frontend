import type { ReactNode } from 'react';
import { Box } from '@mui/material';
import { DIAGRAM_RED } from './diagram-hotspot';
import { helperSx } from './report-form-styles';

/** The legend under a diagram: the recorded swatch, then whatever the diagram adds. */
export function DiagramLegend({ children }: { children?: ReactNode }) {
  return (
    <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1.5, justifyContent: 'center', mt: 1, ...helperSx }}>
      <Box component="span" sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5 }}>
        <Box component="span" sx={{ width: 10, height: 10, borderRadius: '50%', backgroundColor: DIAGRAM_RED }} />Findings recorded
      </Box>
      {children}
    </Box>
  );
}
