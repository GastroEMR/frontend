import { useState, type FormEvent } from 'react';
import { Box, Typography } from '@mui/material';
import { CustomButton, CustomDrawer, CustomInput, CustomLabel, CustomRadio, CustomSelect, DrawerFormFooter } from '../../../components/common';
import dayjs from '../../../lib/dayjs';
import { TIME_FORMAT } from '../../../lib/formatters';
import { palette } from '../../../theme/palette';
import { AgentPill, TonePill } from '../../referrals/components/referral-badges';
import { buttonMd } from '../../referrals/components/referral-control-styles';
import { DAILY_LIMITS, SENDER_LIMIT, TEAMS, WAIT_LIMITS, WARN_DAYS, type AgentMode, type AiAgent, type FaxSender, type StepBy, type Team, type WaitLimit } from '../data/ai-agents';
import { connectionsOf, doneBy, lateNote, MODE_LABEL, readiness, reviewOf, roomToday, waitingSteps, type AgentChoice, type AloneRow, type Broken, type ConnectionRow, type Late } from '../hooks/use-ai-agents';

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

const CONNECTION_PILL: Record<ConnectionRow['state'], { tone: 'success' | 'warning' | 'critical'; label: string }> = {
  ok: { tone: 'success', label: 'Working' },
  soon: { tone: 'warning', label: 'Ends soon' },
  down: { tone: 'critical', label: 'Not connected' },
  unsigned: { tone: 'critical', label: 'No agreement' },
};

function ByPill({ by }: { by: StepBy }) {
  if (by === 'agent') return <AgentPill tone="info" label="Agent" />;
  return by === 'staff' ? <TonePill tone="warning" label="Staff approve" /> : <TonePill tone="neutral" label="A person" />;
}

/** One agent: how it runs, what that means step by step, who gets what it can't finish. Mount it per agent (`key`). */
export default function AiAgentDrawer({
  agent,
  down,
  onBreak,
  alone = [],
  onLook,
  late,
  onLate,
  senders = agent.senders,
  onNote,
  onSave,
  onClose,
}: {
  agent: AiAgent & { savedAt?: string; bySystem?: boolean };
  /** Connections this demo shows as failed, and its switch for the agent's first one. */
  down: Broken;
  onBreak: (name?: string) => void;
  /** What the agent did alone today, a row each with the rule that let it. `onLook`: its own screen has no Looked at button, so the row has one. */
  alone?: AloneRow[];
  onLook?: (id: string) => void;
  /** Nobody looked in time, as this demo shows it, and its switch. */
  late?: Late;
  onLate?: () => void;
  /** The fax senders with their corrections as they stand now, and staff's note for each. */
  senders?: FaxSender[];
  onNote?: (number: string, text: string) => void;
  onSave: (choice: AgentChoice) => void;
  onClose: () => void;
}) {
  const [mode, setMode] = useState(agent.mode);
  const [unfinishedTo, setUnfinishedTo] = useState(agent.unfinishedTo);
  const [saving, setSaving] = useState(false);
  const [waitLimit, setWaitLimit] = useState(agent.waitLimit);
  const [review, setReview] = useState(reviewOf(agent));
  const [noteOf, setNoteOf] = useState<Record<string, string>>({});
  const before = reviewOf(agent);
  const connections = connectionsOf(agent, down);
  const isDown = connections.some(({ state }) => state === 'down');
  const turningOn = mode === 'autonomous' && agent.mode !== 'autonomous';
  const advice = readiness(agent);
  const sameReview = mode !== 'autonomous' || (review.reviewTo === before.reviewTo && review.lookWithin === before.lookWithin && review.dailyLimit === before.dailyLimit);
  const unchanged = mode === agent.mode && (mode === 'off' || (unfinishedTo === agent.unfinishedTo && waitLimit === agent.waitLimit && sameReview));
  const activity = [
    ...(agent.savedAt ? [{ at: agent.savedAt, text: agent.bySystem ? 'The system set this agent back to With staff: nobody looked at its work in time' : `You set this agent to ${MODE_LABEL[agent.mode]}` }] : []),
    ...(agent.activity ?? []),
  ];

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    setTimeout(() => onSave({ mode, unfinishedTo, waitLimit, ...review }), SAVE_MS);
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
            {mode === 'autonomous' && agent.aloneLabel ? (
              <Box>
                <Typography component="h2" sx={{ ...headingSx, mb: '8px' }}>A person still looks afterwards</Typography>
                <Typography sx={{ ...quietSx, mb: '10px' }}>
                  What the agent finishes alone stays marked “{agent.aloneLabel}” in {agent.worksIn} until someone {onLook ? 'presses Looked at below' : 'opens it and presses Looked at'}. {onLook ? 'This page counts' : 'The dashboard and this page count'} what is still waiting.{onLook ? ` The agent's own screen still shows the approval step in this demo, so the items below are samples.` : ''}
                </Typography>
                <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr 1fr' }, gap: '12px' }}>
                  <Box>
                    <CustomLabel label="Who looks" />
                    <CustomSelect
                      name="review-to"
                      placeholder="Select"
                      ariaLabel="Who looks at work the agent did alone"
                      value={review.reviewTo}
                      items={TEAMS.map((team) => ({ value: team, label: team }))}
                      enableDeselect={false}
                      searchable={false}
                      onChange={(event) => setReview({ ...review, reviewTo: event.target.value as Team })}
                    />
                  </Box>
                  <Box>
                    <CustomLabel label="Look within" />
                    <CustomSelect
                      name="look-within"
                      placeholder="Select"
                      ariaLabel="Look at work the agent did alone within"
                      value={review.lookWithin}
                      items={WAIT_LIMITS.map((limit) => ({ value: limit, label: limit }))}
                      enableDeselect={false}
                      searchable={false}
                      onChange={(event) => setReview({ ...review, lookWithin: event.target.value as WaitLimit })}
                    />
                  </Box>
                  <Box>
                    <CustomLabel label="Most alone in a day" />
                    <CustomSelect
                      name="daily-limit"
                      placeholder="Select"
                      ariaLabel="The most the agent may finish alone in a day"
                      value={String(review.dailyLimit)}
                      items={DAILY_LIMITS.map((limit) => ({ value: String(limit), label: `${limit} items` }))}
                      enableDeselect={false}
                      searchable={false}
                      onChange={(event) => setReview({ ...review, dailyLimit: Number(event.target.value) })}
                    />
                  </Box>
                </Box>
                <Typography sx={{ ...quietSx, mt: '8px' }}>
                  Past the daily limit the agent goes on preparing and staff approve. If nobody looks within {review.lookWithin}, an administrator is alerted. After twice that time the agent goes back to With staff by itself.
                </Typography>
                {agent.mode === 'autonomous' ? (
                  <Box sx={{ ...adviceSx(false), mt: '10px' }}>
                    <strong>Today:</strong> {alone.length} of {review.dailyLimit} done alone, {roomToday(review.dailyLimit, alone.length)} left. {alone.filter(({ looked }) => !looked).length} not looked at yet.
                    <br />
                    <strong>Daily summary (sample):</strong> sent to the {review.reviewTo} team at 6:00 PM, in the app and by email. It holds these counts and a link to the list. It never holds a patient’s name, birth date or reason for visit.
                  </Box>
                ) : null}
                {alone.length ? (
                  <Box component="ul" aria-label="Done alone today" sx={{ m: '10px 0 0', p: 0, listStyle: 'none', display: 'grid', gap: '8px' }}>
                    {alone.map((row) => (
                      <Box component="li" key={row.id} sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '4px 12px', p: '8px 12px', border: `1px solid ${palette.neutral['10']}`, borderRadius: '6px' }}>
                        <Box sx={{ flex: '1 1 260px', minWidth: 0 }}>
                          <Typography sx={{ fontSize: 14, color: palette.neutral['80'] }}>{row.what} · {dayjs(row.at).format(TIME_FORMAT)}</Typography>
                          <Typography sx={quietSx}>Allowed by: {row.step}. {row.rule}.</Typography>
                        </Box>
                        {row.looked ? <TonePill tone="success" label="Looked at" /> : onLook ? <CustomButton variant="outline" sx={buttonMd} onClick={() => onLook(row.id)}>Looked at</CustomButton> : <TonePill tone="warning" label="Not looked at" />}
                      </Box>
                    ))}
                  </Box>
                ) : null}
                {late ? <Box role="alert" sx={{ ...adviceSx(true), mt: '10px' }}>{lateNote(late, review)}</Box> : null}
                {onLate && agent.mode === 'autonomous' ? (
                  <Box sx={{ mt: '10px' }}>
                    <CustomButton variant="outline" sx={buttonMd} onClick={onLate}>
                      {late === 'alerted' ? 'Show twice the time passing (sample)' : 'Show nobody looking in time (sample)'}
                    </CustomButton>
                  </Box>
                ) : null}
              </Box>
            ) : null}
          </>
        )}

        <Box>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', mb: '4px' }}>
            <Typography component="h2" sx={headingSx}>Connections</Typography>
            <CustomButton variant="outline" sx={buttonMd} onClick={() => onBreak(isDown ? undefined : agent.connections[0].name)}>
              {isDown ? 'Show it working again (sample)' : 'Show a failure (sample)'}
            </CustomButton>
          </Box>
          <Box component="ul" sx={listSx}>
            {connections.map((connection) => (
              <Box component="li" key={connection.name} sx={stepSx}>
                <Box sx={{ minWidth: 0 }}>
                  <Typography sx={textSx}>{connection.name}</Typography>
                  <Typography sx={quietSx}>{connection.text}</Typography>
                </Box>
                <Box sx={{ flexShrink: 0 }}><TonePill {...CONNECTION_PILL[connection.state]} /></Box>
              </Box>
            ))}
          </Box>
          <Typography sx={{ ...quietSx, mt: '6px' }}>
            Each one is tested every 15 minutes. When one stops, the {unfinishedTo} team and an administrator are told, and the agent’s own screen says so. A sign-in is shown as ending soon {WARN_DAYS} days ahead.
          </Typography>
        </Box>

        {senders?.length ? (
          <Box>
            <Typography component="h2" sx={{ ...headingSx, mb: '4px' }}>Corrections by sender (sample, last 30 days)</Typography>
            <Box component="ul" sx={listSx}>
              {senders.map((sender) => (
                <Box component="li" key={sender.number} sx={stepSx}>
                  <Box sx={{ minWidth: 0, flex: 1 }}>
                    <Typography sx={textSx}>{sender.from} · {sender.number}</Typography>
                    <Typography sx={quietSx}>Staff corrected {sender.corrected} of {sender.faxes} faxes</Typography>
                    {onNote ? (
                      <Box sx={{ mt: '6px' }}>
                        <CustomInput
                          name={`sender-note-${sender.number}`}
                          placeholder="Note for whoever reads this sender’s next fax"
                          ariaLabel={`Note for faxes from ${sender.from}`}
                          value={noteOf[sender.number] ?? sender.note ?? ''}
                          bgWhite
                          onChange={(event) => { setNoteOf({ ...noteOf, [sender.number]: event.target.value }); onNote(sender.number, event.target.value); }}
                        />
                      </Box>
                    ) : null}
                  </Box>
                  <Box sx={{ flexShrink: 0 }}>{sender.corrected >= SENDER_LIMIT ? <TonePill tone="warning" label="Always to staff" /> : null}</Box>
                </Box>
              ))}
            </Box>
            <Typography sx={{ ...quietSx, mt: '6px' }}>
              After {SENDER_LIMIT} corrections in 30 days, that sender’s faxes always wait for staff, even when the agent is fully autonomous. A note is shown beside the next fax from that number. It never changes a rule.
            </Typography>
          </Box>
        ) : null}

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
