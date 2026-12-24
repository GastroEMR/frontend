import { useState, type FormEvent } from 'react';
import { Box, Typography } from '@mui/material';
import { CustomDrawer, CustomLabel, CustomRadio, CustomSelect, DrawerFormFooter } from '../../../components/common';
import dayjs from '../../../lib/dayjs';
import { palette } from '../../../theme/palette';
import { AgentPill, TonePill } from '../../referrals/components/referral-badges';
import { TEAMS, WAIT_LIMITS, type AgentMode, type AiAgent, type StepBy, type Team, type WaitLimit } from '../data/ai-agents';
import { doneBy, MODE_LABEL, readiness, waitingSteps, type AgentChoice } from '../hooks/use-ai-agents';

const MODES: { mode: AgentMode; text: string }[] = [
  { mode: 'off', text: 'Staff do this work by hand.' },
  { mode: 'staff', text: 'The agent does the routine steps. Staff approve the steps marked below.' },
  { mode: 'autonomous', text: 'Nobody approves. The agent finishes what passes its checks and sends the rest to a person.' },
];

/** The simulated wait for a save. */
const SAVE_MS = 700;

const headingSx = { fontSize: 14, fontWeight: 600, color: palette.neutral['80'] };
const textSx = { fontSize: 14, color: palette.neutral['80'] };
const quietSx = { fontSize: 13, color: palette.neutral['60'] };
const listSx = { m: 0, p: 0, listStyle: 'none' };
const modeSx = (on: boolean) => ({
  p: '10px 12px',
  border: `1px solid ${on ? palette.primary.main : palette.neutral['20']}`,
  borderRadius: '6px',
  backgroundColor: on ? palette.primary['00'] : palette.common.white,
  cursor: 'pointer',
  // The radio's own grey text and pale focus ring are lost on the selected card's blue.
  '& [id$="-text"]': { color: palette.neutral['60'] },
  '& [role="radio"]:focus-visible': { outline: `2px solid ${palette.primary.main}`, outlineOffset: '2px' },
});
const adviceSx = (wait: boolean) => ({
  p: '10px 12px',
  borderRadius: '6px',
  backgroundColor: wait ? palette.warning.bannerBackground : palette.neutral['05'],
  fontSize: 13,
  color: wait ? palette.warning['70'] : palette.neutral['70'],
  '& ul': { m: '4px 0 8px', pl: '18px', listStyle: 'disc' },
});
const stepSx = {
  display: 'flex',
  alignItems: 'flex-start',
  justifyContent: 'space-between',
  gap: '12px',
  py: '10px',
  borderTop: `1px solid ${palette.neutral['10']}`,
};

function ByPill({ by }: { by: StepBy }) {
  if (by === 'agent') return <AgentPill tone="info" label="Agent" />;
  return by === 'staff' ? <TonePill tone="warning" label="Staff approve" /> : <TonePill tone="neutral" label="A person" />;
}

/** One agent: how it runs, what that means step by step, who gets what it can't finish. Mount it per agent (`key`). */
export default function AiAgentDrawer({
  agent,
  onSave,
  onClose,
}: {
  agent: AiAgent & { savedAt?: string };
  onSave: (choice: AgentChoice) => void;
  onClose: () => void;
}) {
  const [mode, setMode] = useState(agent.mode);
  const [unfinishedTo, setUnfinishedTo] = useState(agent.unfinishedTo);
  const [saving, setSaving] = useState(false);
  const [waitLimit, setWaitLimit] = useState(agent.waitLimit);
  const turningOn = mode === 'autonomous' && agent.mode !== 'autonomous';
  const advice = readiness(agent);
  const unchanged = mode === agent.mode && (mode === 'off' || (unfinishedTo === agent.unfinishedTo && waitLimit === agent.waitLimit));
  const activity = [
    ...(agent.savedAt ? [{ at: agent.savedAt, text: `You set this agent to ${MODE_LABEL[agent.mode]}` }] : []),
    ...(agent.activity ?? []),
  ];

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    setTimeout(() => onSave({ mode, unfinishedTo, waitLimit }), SAVE_MS);
  };

  return (
    <CustomDrawer open title={agent.name} onClose={onClose} drawerWidth={{ xs: '100vw', sm: '520px', md: '560px' }}>
      <Box component="form" onSubmit={submit} sx={{ display: 'flex', flexDirection: 'column', gap: '20px', minHeight: '100%', pb: 2 }}>
        <Box>
          <Typography sx={textSx}>{agent.summary}. Works in {agent.worksIn}.</Typography>
          <Typography sx={quietSx}>Simulated: a change here does not reach the other screens yet.</Typography>
        </Box>

        <Box role="radiogroup" aria-label="How it runs" sx={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <Typography component="h2" sx={headingSx}>How it runs</Typography>
          {MODES.map((option) => (
            <Box key={option.mode} sx={modeSx(mode === option.mode)} onClick={() => setMode(option.mode)}>
              <CustomRadio
                name="agent-mode"
                label={MODE_LABEL[option.mode]}
                supportingText={option.text}
                checked={mode === option.mode}
                onChange={() => setMode(option.mode)}
              />
            </Box>
          ))}
          {turningOn ? (
            <Box role="status" sx={adviceSx(advice.wait)}>
              <strong>Staff will no longer approve:</strong>
              <ul>
                {waitingSteps(agent, 'staff').map((step) => <li key={step.name}>{step.name}</li>)}
              </ul>
              {advice.text}
            </Box>
          ) : null}
        </Box>

        {mode === 'off' ? (
          <Typography sx={quietSx}>Choose With staff or Fully autonomous to see who does each step.</Typography>
        ) : (
          <>
            <Box>
              <Typography component="h2" sx={{ ...headingSx, mb: '8px' }}>Who does each step</Typography>
              <Box component="ul" sx={listSx}>
                {agent.steps.map((step) => {
                  const by = doneBy(step, mode);
                  return (
                    <Box component="li" key={step.name} sx={stepSx}>
                      <Box sx={{ minWidth: 0 }}>
                        <Typography sx={textSx}>{step.name}</Typography>
                        {/* With staff, the rule for acting alone is not in force yet, so it is not shown. */}
                        {step.rule && by !== 'staff' ? <Typography sx={quietSx}>{step.rule}</Typography> : null}
                      </Box>
                      <Box sx={{ flexShrink: 0 }}>
                        <ByPill by={by} />
                      </Box>
                    </Box>
                  );
                })}
              </Box>
            </Box>

            <Box>
              <Typography component="h2" sx={{ ...headingSx, mb: '8px' }}>Items the agent can't finish</Typography>
              <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: '12px' }}>
                <Box>
                  <CustomLabel label="Send them to" />
                  <CustomSelect
                    name="unfinished-to"
                    placeholder="Select"
                    ariaLabel="Send items the agent can't finish to"
                    value={unfinishedTo}
                    items={TEAMS.map((team) => ({ value: team, label: team }))}
                    enableDeselect={false}
                    searchable={false}
                    onChange={(event) => setUnfinishedTo(event.target.value as Team)}
                  />
                </Box>
                <Box>
                  <CustomLabel label="Alert an administrator after" />
                  <CustomSelect
                    name="wait-limit"
                    placeholder="Select"
                    ariaLabel="Alert an administrator if nobody acts after"
                    value={waitLimit}
                    items={WAIT_LIMITS.map((limit) => ({ value: limit, label: limit }))}
                    enableDeselect={false}
                    searchable={false}
                    onChange={(event) => setWaitLimit(event.target.value as WaitLimit)}
                  />
                </Box>
              </Box>
            </Box>
          </>
        )}

        {activity.length ? (
          <Box>
            <Typography component="h2" sx={{ ...headingSx, mb: '8px' }}>Recent activity (sample)</Typography>
            <Box component="ul" sx={listSx}>
              {activity.map((entry) => (
                <Box component="li" key={entry.at} sx={{ display: 'grid', gridTemplateColumns: '76px minmax(0, 1fr)', gap: '10px', py: '4px', fontSize: 13 }}>
                  <Box component="span" sx={{ color: palette.neutral['60'] }}>{dayjs(entry.at).format('hh:mm A')}</Box>
                  <span>{entry.text}</span>
                </Box>
              ))}
            </Box>
          </Box>
        ) : null}

        <DrawerFormFooter
          error={null}
          isSaving={saving}
          saveLabel={turningOn ? 'Turn on fully autonomous' : 'Save'}
          saveDisabled={unchanged}
          onCancel={onClose}
          sticky
        />
      </Box>
    </CustomDrawer>
  );
}
