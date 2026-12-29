import { Box, Typography } from '@mui/material';
import { Link } from 'react-router-dom';
import { MaterialSymbol } from '../../../components/common';
import { TonePill } from '../../referrals/components/referral-badges';
import { type AgentApproval, useAgentApprovals } from '../hooks/use-agent-approvals';
import DashboardCard from './dashboard-card';
import { doneHeadSx, quickActionTileSx, quickActionsStripSx } from './messages-card-styles';

const tiles = (lines: AgentApproval[]) => lines.map(({ label, count, to, icon, look }) => (
  <Box key={label} component={Link} to={to} sx={quickActionTileSx}>
    <MaterialSymbol name={icon} size={18} />
    {label}
    <TonePill tone={look ? 'info' : 'warning'} label={String(count)} />
  </Box>
));

/** What the AI agents prepared and a person still has to approve or look at. Each line opens the screen the work is on. */
export default function AgentApprovalsCard() {
  const lines = useAgentApprovals();
  if (!lines.length) return null;
  const waiting = lines.filter(({ look }) => !look);
  const done = lines.filter(({ look }) => look);
  const total = waiting.reduce((sum, { count }) => sum + count, 0);
  return (
    <DashboardCard icon="auto_awesome" title="Waiting for approval" count={String(total)} action={<TonePill tone="neutral" label="Simulated" />} sx={{ flexShrink: 0 }}>
      {waiting.length ? <Box sx={quickActionsStripSx}>{tiles(waiting)}</Box> : null}
      {done.length ? (
        <>
          <Typography sx={doneHeadSx}>Done by the agents alone, not looked at yet</Typography>
          <Box sx={quickActionsStripSx}>{tiles(done)}</Box>
        </>
      ) : null}
    </DashboardCard>
  );
}
