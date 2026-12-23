import { useState } from 'react';
import { Tooltip, Typography } from '@mui/material';

/**
 * One line, cut with … past `maxWidth`; the full text shows on hover, but only
 * when it was actually cut.
 */
export default function Clip({ text, maxWidth = 220 }: { text: string; maxWidth?: number }) {
  const [cut, setCut] = useState(false);
  return (
    <Tooltip title={cut ? text : ''} placement="top-start">
      <Typography
        noWrap
        component="span"
        // Paper has no tooltip: the whole text prints, wrapped.
        sx={{ display: 'block', maxWidth: { xs: 'none', sm: maxWidth }, fontSize: 'inherit', '@media print': { whiteSpace: 'normal', maxWidth: 'none' } }}
        onMouseEnter={(event) => setCut(event.currentTarget.scrollWidth > event.currentTarget.clientWidth)}
      >
        {text}
      </Typography>
    </Tooltip>
  );
}
