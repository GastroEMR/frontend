import { useState } from 'react';
import { Box, IconButton } from '@mui/material';
import { MaterialSymbol } from '../../../../components/common';
import { palette } from '../../../../theme/palette';

/**
 * A value that is masked until the patient asks to see it.
 *
 * MASKED BY DEFAULT, and the default is the point. This is their own SSN, so
 * they are entitled to it — but a portal is read on a laptop in a kitchen, on
 * a phone on a bus, and over a shoulder in a waiting room. Printing nine
 * digits the moment the page paints hands them to whoever is behind you, for
 * a number almost nobody opened the screen to check.
 *
 * Revealing is per-render and never remembered: navigating away and back masks
 * it again, because "I wanted to see it once" is not "show it from now on".
 */
export default function MaskedValue({
  masked,
  revealed,
  label,
}: {
  masked: string;
  revealed: string;
  /** Names what is being revealed, for the toggle's accessible name. */
  label: string;
}) {
  const [isRevealed, setIsRevealed] = useState(false);

  if (!revealed) return <>—</>;

  return (
    <Box component="span" sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5 }}>
      {isRevealed ? revealed : masked}
      <IconButton
        onClick={() => setIsRevealed((shown) => !shown)}
        aria-label={isRevealed ? `Hide ${label}` : `Show ${label}`}
        aria-pressed={isRevealed}
        size="small"
        sx={{ color: palette.text.secondary, p: 0.25 }}
      >
        <MaterialSymbol name={isRevealed ? 'visibility_off' : 'visibility'} size={16} />
      </IconButton>
    </Box>
  );
}
