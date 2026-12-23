import { Box } from '@mui/material';
import MaterialSymbol from '../material-symbol/material-symbol';
import { lookupDeniedHintSx, lookupDeniedText } from './lookup-denied-hint-styles';

export interface LookupDeniedHintProps {
  /** What the role may not read, as the user would say it: "patient search", "free slots". */
  thing: string;
}

/**
 * Shown under a field whose options the role may not read (the API answered
 * 403). It replaces the empty list or the "nothing configured" message that a
 * refused lookup would otherwise look like, and says the work can go on — a
 * lookup the role lacks never blocks the action it was helping with.
 */
export default function LookupDeniedHint({ thing }: LookupDeniedHintProps) {
  return (
    <Box role="note" sx={lookupDeniedHintSx}>
      <MaterialSymbol name="lock" size={14} />
      {lookupDeniedText(thing)}
    </Box>
  );
}
