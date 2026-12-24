import { Box } from '@mui/material';
import { Link } from 'react-router-dom';
import { MaterialSymbol } from '../../../components/common';
import { palette } from '../../../theme/palette';
import { modeOf } from '../hooks/use-ai-agents';

/**
 * On an agent's own screen: how Settings > AI Agents has it running, when that is not the usual "with staff". `alone`
 * says what it now does with no approval; `still` what this demo screen keeps asking for anyway.
 */
export default function AgentModeNote({ agent, name, alone, still }: { agent: string; name: string; alone: string; still?: string }) {
  const mode = modeOf(agent);
  if (mode === 'staff') return null;
  const off = mode === 'off';
  return (
    <Box
      role="status"
      sx={{
        flex: 'none', width: '100%', boxSizing: 'border-box', display: 'flex', alignItems: 'flex-start', gap: 1, p: '8px 12px', borderRadius: '8px', fontSize: 13, lineHeight: 1.5,
        color: off ? palette.neutral['70'] : palette.informative['70'], backgroundColor: off ? palette.neutral['05'] : palette.informative['01'],
        '& a': { fontWeight: 600, color: 'inherit' },
      }}
    >
      <MaterialSymbol name={off ? 'info' : 'auto_awesome'} size={18} />
      <span>
        <strong>{off ? `${name} is off.` : `${name} runs fully autonomous.`}</strong>{' '}
        {off ? 'Staff do this work by hand. What it prepared before it was turned off is still listed.' : `${alone}${still ? ` ${still}` : ''}`}{' '}
        <Link to="/settings/ai-agents/manage">Change in Settings</Link>
      </span>
    </Box>
  );
}
