import { Box } from '@mui/material';
import { Link } from 'react-router-dom';
import { MaterialSymbol } from '../../../components/common';
import { palette } from '../../../theme/palette';
import { brokenOf, lateOf, modeOf } from '../hooks/use-ai-agents';

/**
 * On an agent's own screen: how Settings > AI Agents has it running, when that is not the usual "with staff". `alone`
 * says what it now does with no approval; `still` what this demo screen keeps asking for anyway. Above it, a
 * connection that is down: staff must never read a stopped agent as "nothing new".
 */
export default function AgentModeNote({ agent, name, alone, still }: { agent: string; name: string; alone: string; still?: string }) {
  const mode = modeOf(agent);
  const down = mode === 'off' ? undefined : brokenOf(agent);
  const off = mode === 'off';
  const late = lateOf(agent);
  return (
    <>
    {down ? (
      <Box
        role="alert"
        sx={{
          flex: 'none', width: '100%', boxSizing: 'border-box', display: 'flex', alignItems: 'flex-start', gap: 1, p: '8px 12px', borderRadius: '8px', fontSize: 13, lineHeight: 1.5,
          color: palette.negative['70'], backgroundColor: palette.negative['01'], '& a': { fontWeight: 600, color: 'inherit' },
        }}
      >
        <MaterialSymbol name="error" size={18} />
        <span>
          <strong>{down.name} is not connected.</strong> {down.text} This is not “nothing new”: work by hand until it is back. An administrator was told.{' '}
          <Link to="/settings/ai-agents/manage">See in Settings</Link>
        </span>
      </Box>
    ) : null}
    {late ? (
      <Box
        role="alert"
        sx={{
          flex: 'none', width: '100%', boxSizing: 'border-box', display: 'flex', alignItems: 'flex-start', gap: 1, p: '8px 12px', borderRadius: '8px', fontSize: 13, lineHeight: 1.5,
          color: palette.warning['70'], backgroundColor: palette.warning.bannerBackground, '& a': { fontWeight: 600, color: 'inherit' },
        }}
      >
        <MaterialSymbol name="warning" size={18} />
        <span>
          {late === 'alerted'
            ? <><strong>Nobody looked at what {name.toLowerCase()} did alone in time.</strong> An administrator was alerted. Open the items marked as done by the agent and press Looked at.</>
            : <><strong>{name} was set back to With staff by the system.</strong> Nobody looked at its work in time, so staff approve again.</>}{' '}
          <Link to="/settings/ai-agents/manage">See in Settings</Link>
        </span>
      </Box>
    ) : null}
    {mode === 'staff' ? null : (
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
    )}
    </>
  );
}
