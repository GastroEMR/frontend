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
import type { AgentMode, AiAgent, AloneItem } from '../data/ai-agents';
import { brokenOf, connectionsOf, lateNote, lateOf, MODE_LABEL, reviewOf, useAiAgents, waitingSteps, withRules } from '../hooks/use-ai-agents';
import { aloneRows as faxRows, fileAlone, sendersNow, setSenderNote } from '../../referrals/hooks/use-fax-agent';
import { aloneRows as estimateRows, sendAlone } from '../../schedule/hooks/use-coverage-run';
import { aloneRows as orderRows, offerAlone } from '../../schedule/hooks/use-procedure-orders';
import { aloneRows as cardRows, replaceAlone } from '../../schedule/hooks/use-self-check-in';
import { aloneRows as callRows, bookAlone } from '../../communication/hooks/use-voice-calls';
import { aloneRows as moveRows, moveAlone } from '../../communication/hooks/use-text-agent';
import { aloneRows as voicemailRows, textAlone } from '../../communication/hooks/use-voicemail';
import { aloneRows as requestRows, confirmAlone } from '../../leads/hooks/use-screening';
import { aloneRows as batchRows, startAlone } from '../../tasks/hooks/use-recall-outreach';

const told = (count: number, verb: string, one: string, many: string) => (count ? ` It ${verb} ${count} ${count === 1 ? one : many} that passed its rule.` : '');

/** What an agent finishes the moment the approvals are taken away: everything waiting that passes its rule. */
const ALONE: Record<string, (limit: number) => string> = {
  fax: (limit) => { const count = fileAlone(limit); return count ? ` It filed ${count} waiting ${count === 1 ? 'fax' : 'faxes'} that passed its checks.` : ''; },
  insurance: (limit) => { const count = sendAlone(limit); return count ? ` It sent ${count} waiting ${count === 1 ? 'estimate' : 'estimates'} with every amount known.` : ''; },
  voicemail: () => told(textAlone(), 'sent', 'waiting text', 'waiting texts'),
  voice: () => told(bookAlone(), 'booked', 'held time', 'held times'),
  reschedule: () => told(moveAlone(), 'moved', 'visit to the time the patient picked', 'visits to the times the patients picked'),
  screening: () => told(confirmAlone(), 'confirmed', 'waiting request', 'waiting requests'),
  'check-in': () => told(replaceAlone(), 'replaced the insurance from', 'new card', 'new cards'),
  procedures: () => told(offerAlone(), 'sent the times of', 'order', 'orders'),
  recall: () => { const count = startAlone(); return count ? ` It started the weekly batch for ${count} patients.` : ''; },
};

/** What each agent did alone today, read when the page is drawn so it is right after a change on the agent's own screen. */
const OWN_ROWS: Record<string, () => AloneItem[]> = {
  fax: () => faxRows(), insurance: () => estimateRows(), voicemail: () => voicemailRows(), voice: () => callRows(), reschedule: () => moveRows(),
  screening: () => requestRows(), 'check-in': () => cardRows(), procedures: () => orderRows(), recall: () => batchRows(),
};
const aloneOf = (agent: AiAgent) => OWN_ROWS[agent.id]?.() ?? [];

/** Under the mode: how much of the agent's own work still waits for a person to look at it. */
function Unseen({ agent }: { agent: AiAgent }) {
  const count = aloneOf(agent).filter(({ looked }) => !looked).length;
  return count ? <Box sx={{ mt: 0.5, fontSize: 13, color: palette.neutral['60'], ...wrapSx }}>{count} done alone, not looked at yet</Box> : null;
}

/** Under the mode: a connection that is down, or a sign-in that ends soon. Nothing while all of them work. */
function Connection({ agent }: { agent: AiAgent }) {
  const down = brokenOf(agent.id);
  const rows = connectionsOf(agent, {});
  const soon = rows.find(({ state }) => state === 'soon');
  const unsigned = rows.find(({ state }) => state === 'unsigned');
  const late = lateOf(agent.id);
  if (late) return <Box sx={{ mt: 0.5, fontSize: 13, fontWeight: 600, color: palette.warning['70'], ...wrapSx }}>{lateNote(late, reviewOf(agent))}</Box>;
  if (unsigned) return <Box sx={{ mt: 0.5, fontSize: 13, color: palette.negative['70'], ...wrapSx }}>{unsigned.name}: no signed agreement</Box>;
  if (down) return <Box sx={{ mt: 0.5, fontSize: 13, fontWeight: 600, color: palette.negative['70'], ...wrapSx }}>{down.name} is not connected</Box>;
  return soon ? <Box sx={{ mt: 0.5, fontSize: 13, color: palette.warning['70'], ...wrapSx }}>{soon.name}: sign-in ends in {soon.endsIn} days</Box> : null;
}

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
        <Box sx={{ display: { sm: 'none' }, mt: 0.5 }}><ModePill mode={agent.mode} /><Unseen agent={agent} /><Connection agent={agent} /></Box>
      </>
    ),
  },
  { id: 'mode', label: 'How It Runs', width: '15%', render: (agent) => <><ModePill mode={agent.mode} /><Unseen agent={agent} /><Connection agent={agent} /></> },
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
  {
    id: 'unfinished',
    label: 'Unfinished Items To',
    width: '16%',
    render: (agent) => {
      if (agent.mode === 'off') return '-';
      const { reviewTo, lookWithin } = reviewOf(agent);
      return agent.mode === 'autonomous' ? <>{agent.unfinishedTo}<Box sx={{ fontSize: 13, color: palette.neutral['60'], ...wrapSx }}>{reviewTo} looks within {lookWithin}</Box></> : agent.unfinishedTo;
    },
  },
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
 * (`data/ai-agents.ts`). The agent's own screen shows the mode (`components/agent-mode-note.tsx`) and acts on it: fully
 * autonomous finishes what passes the agent's rule. The scribe has nothing it may finish alone here.
 */
export default function AiAgentsPage() {
  const navigate = useNavigate();
  const { agents, save, down, setBroken, late, showLate } = useAiAgents();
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
          down={down}
          onBreak={(name) => setBroken(open.id, name)}
          alone={withRules(open, aloneOf(open))}
          late={late[open.id]}
          onLate={open.aloneLabel ? () => {
            if (showLate(open.id) !== 'returned') return;
            setOpenId('');
            showSuccess(`${open.name} was set back to With staff: nobody looked at its work in time.`);
          } : undefined}
          senders={open.id === 'fax' ? sendersNow() : undefined}
          onNote={open.id === 'fax' ? setSenderNote : undefined}
          onClose={() => setOpenId('')}
          onSave={(choice) => {
            save(open.id, choice);
            setOpenId('');
            const did = choice.mode === 'autonomous' && open.mode !== 'autonomous' ? ALONE[open.id]?.(choice.dailyLimit) ?? '' : '';
            showSuccess(`${open.name} is now set to: ${MODE_LABEL[choice.mode]}.${did}`);
          }}
        />
      ) : null}
      {snackbar}
    </Box>
  );
}
