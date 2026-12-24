import { useState } from 'react';
import { Box, IconButton, Typography, useMediaQuery, useTheme } from '@mui/material';
import ArrowBackIosNewIcon from '@mui/icons-material/ArrowBackIosNew';
import { useNavigate } from 'react-router-dom';
import { CustomButton, DataTable, listPageSx, listTableRegionSx, listToolbarSx, type DataTableColumn } from '../../../components/common';
import { useSnackbar } from '../../../hooks/use-snackbar';
import { palette } from '../../../theme/palette';
import { AgentPill, TonePill } from '../../referrals/components/referral-badges';
import { buttonMd } from '../../referrals/components/referral-control-styles';
import AiAgentDrawer from '../components/ai-agent-drawer';
import type { AgentMode, AiAgent } from '../data/ai-agents';
import { MODE_LABEL, useAiAgents, waitingSteps } from '../hooks/use-ai-agents';
import { fileAlone } from '../../referrals/hooks/use-fax-agent';
import { sendAlone } from '../../schedule/hooks/use-coverage-run';

/** What an agent finishes the moment the approvals are taken away: everything waiting that passes its rule. */
const ALONE: Record<string, () => string> = {
  fax: () => { const count = fileAlone(); return count ? ` It filed ${count} waiting ${count === 1 ? 'fax' : 'faxes'} that matched one chart.` : ''; },
  insurance: () => { const count = sendAlone(); return count ? ` It sent ${count} waiting ${count === 1 ? 'estimate' : 'estimates'} with every amount known.` : ''; },
};

function ModePill({ mode }: { mode: AgentMode }) {
  if (mode === 'autonomous') return <AgentPill tone="info" label={MODE_LABEL.autonomous} />;
  return <TonePill tone={mode === 'staff' ? 'success' : 'neutral'} label={MODE_LABEL[mode]} />;
}

/** The table keeps its cells on one line; these ones wrap instead of being cut. */
const wrapSx = { whiteSpace: 'normal' } as const;

/** A phone has room for the name and Manage: the mode moves under the name, and the drawer has the rest. */
const PHONE_COLUMNS = ['agent', 'action'];

const columns = (onManage: (agent: AiAgent) => void): DataTableColumn<AiAgent>[] => [
  {
    id: 'agent',
    label: 'Agent',
    width: '27%',
    render: (agent) => (
      <>
        <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1, fontWeight: 600 }}>{agent.name}{agent.nextPhase ? <TonePill tone="neutral" label="Next phase" /> : null}</Box>
        <Box sx={{ fontSize: 13, color: palette.neutral['60'], ...wrapSx }}>{agent.summary}</Box>
        <Box sx={{ display: { sm: 'none' }, mt: 0.5 }}><ModePill mode={agent.mode} /></Box>
      </>
    ),
  },
  { id: 'mode', label: 'How It Runs', width: '15%', render: (agent) => <ModePill mode={agent.mode} /> },
  {
    id: 'waits',
    label: 'Staff Approve',
    width: '23%',
    render: (agent) => {
      if (agent.mode === 'off') return '-';
      const steps = waitingSteps(agent, agent.mode);
      return steps.length ? steps.map((step) => <Box key={step.name} sx={wrapSx}>{step.name}</Box>) : 'Nothing';
    },
  },
  { id: 'unfinished', label: 'Unfinished Items To', width: '16%', render: (agent) => (agent.mode === 'off' ? '-' : agent.unfinishedTo) },
  { id: 'where', label: 'Works In', width: '19%', render: (agent) => <Box sx={wrapSx}>{agent.worksIn}</Box> },
  {
    id: 'action',
    label: 'Action',
    width: 110,
    render: (agent) => (
      <CustomButton variant="outline" sx={buttonMd} aria-label={`Manage ${agent.name}`} onClick={() => onManage(agent)}>
        Manage
      </CustomButton>
    ),
  },
];

/**
 * Settings → AI Agents: every agent, and whether it runs with staff approval or on its own. A design on sample data
 * (`data/ai-agents.ts`). The agent's own screen shows the mode (`components/agent-mode-note.tsx`), and the fax and
 * insurance agents act on it: fully autonomous finishes what passes their rule.
 */
export default function AiAgentsPage() {
  const navigate = useNavigate();
  const { agents, save } = useAiAgents();
  const [openId, setOpenId] = useState('');
  const { showSuccess, snackbar } = useSnackbar();
  const theme = useTheme();
  const isPhone = useMediaQuery(theme.breakpoints.down('sm'));
  const allColumns = columns((agent) => setOpenId(agent.id));
  const open = agents.find(({ id }) => id === openId);

  return (
    <Box sx={listPageSx}>
      <Box sx={listToolbarSx}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <IconButton aria-label="Back to settings" onClick={() => navigate('/settings')} sx={{ color: palette.text.primary, p: 0.75 }}>
            <ArrowBackIosNewIcon sx={{ fontSize: 14 }} />
          </IconButton>
          <Typography component="h1" sx={{ fontSize: 18, fontWeight: 600, color: palette.text.primary }}>AI Agents</Typography>
          <TonePill tone="neutral" label="Simulated" />
        </Box>
      </Box>
      <Box sx={listTableRegionSx}>
        <DataTable
          ariaLabel="AI agents"
          columns={isPhone ? allColumns.filter(({ id }) => PHONE_COLUMNS.includes(id)) : allColumns}
          rows={agents}
          getRowKey={(agent) => agent.id}
          tableLayout="fixed"
          minWidth={isPhone ? 0 : 1080}
          fillHeight
        />
      </Box>
      {open ? (
        <AiAgentDrawer
          key={open.id}
          agent={open}
          onClose={() => setOpenId('')}
          onSave={(choice) => {
            save(open.id, choice);
            setOpenId('');
            const did = choice.mode === 'autonomous' && open.mode !== 'autonomous' ? ALONE[open.id]?.() ?? '' : '';
            showSuccess(`${open.name} is now set to: ${MODE_LABEL[choice.mode]}.${did}`);
          }}
        />
      ) : null}
      {snackbar}
    </Box>
  );
}
