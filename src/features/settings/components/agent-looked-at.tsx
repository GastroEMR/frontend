import { Box, Typography } from '@mui/material';
import { CustomButton, MaterialSymbol } from '../../../components/common';
import { formatDateTime } from '../../../lib/formatters';
import { buttonMd } from '../../referrals/components/referral-control-styles';
import { boxSx, checkedSx, headingSx, quietSx } from '../../referrals/components/referral-fax-agent-styles';

/**
 * Under work an agent finished with nobody approving (fully autonomous): a person still looks at it afterwards.
 * `at` is when someone did. Looking changes nothing in the chart; what is wrong is undone with the button beside it.
 */
export default function AgentLookedAt({ at, undo, onLook }: { at?: string; undo: string; onLook: () => void }) {
  if (at) return <Box sx={checkedSx}><MaterialSymbol name="check_circle" size={16} />You looked at this on {formatDateTime(at)}</Box>;
  return (
    <Box sx={boxSx}>
      <Typography component="h4" sx={headingSx}>Nobody has looked at this yet</Typography>
      <Typography sx={quietSx}>The agent did this alone. Check it against the source, then mark it as looked at. If it is wrong, use “{undo}” below.</Typography>
      <div>
        <CustomButton sx={buttonMd} onClick={onLook}>Looked at</CustomButton>
      </div>
    </Box>
  );
}
