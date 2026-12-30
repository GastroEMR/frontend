import { useState } from 'react';
import { Box, Typography } from '@mui/material';
import { CustomButton, MaterialSymbol } from '../../../components/common';
import dayjs from '../../../lib/dayjs';
import { formatDate, TIME_FORMAT } from '../../../lib/formatters';
import AgentWorking from '../../referrals/components/agent-working';
import { AgentPill, TonePill } from '../../referrals/components/referral-badges';
import { buttonMd } from '../../referrals/components/referral-control-styles';
import {
  agentBodySx, agentFootSx, agentHeadSx, agentPanelSx, agentScrollSx, boxSx, checkedSx, effectsSx, headingSx, historySx, quietSx, textSx, titleSx,
} from '../../referrals/components/referral-fax-agent-styles';
import { CARD_NEW, CARD_ON_FILE, DESK_STAFF, FORMS, INTAKE_FORMS, type CheckInVisit } from '../data/self-check-in-data';
import { amountDue, checkedInBy, collectedOf, SELF_CHECK_IN_BADGE, statusOf, type SelfCheckInRun, type SelfCheckInStatus } from '../hooks/use-self-check-in';
import AgentLookedAt from '../../settings/components/agent-looked-at';
import { factsSx, noteSx, visitCardSx, visitHeadSx } from './coverage-run-styles';

/** Takes back what the agent replaced alone. */
const UNDO = 'Put the old insurance back';

const TITLE: Record<SelfCheckInStatus, [title: string, text: string]> = {
  help: ['The agent stopped and needs the front desk', 'It never skips a step for the patient. Finish this one together at the desk.'],
  unsent: ['The agent did not send the link', 'It fills in every message and checks it before sending. One with an empty field never goes to a patient. Send it once the field is fixed, or the patient uses the tablet in the lobby.'],
  approve: ['The patient photographed a different card', 'The agent checked the new card with the plan then and there and showed the copay. The insurance on file has not changed: the agent shows the two side by side, because a misread member ID gets claims refused.'],
  alone: ['The agent replaced the insurance on its own', 'Nobody approved this. The agent runs fully autonomous: the plan confirmed that the new policy is active. The old policy stays in the history.'],
  arrived: ['The patient is here', 'They finished every step they can do alone.'],
  here: ['The patient says they are here', 'They tapped "I am here" on the link. The link works from anywhere, so the agent did not mark them Arrived. Mark Arrived when you see them.'],
  ready: ['Finished at home, not here yet', 'A tap on the tablet in the lobby marks them Arrived. A tap on their own phone only tells you they say they are here.'],
  waiting: ['The patient has the link', 'Nothing to do yet. If they do not use it, the tablet in the lobby takes them through the same steps.'],
  done: ['The care team has the patient', 'Check-in is over for this visit.'],
};

/** One visit: what the patient did by themselves, and what the agent did or left to staff. */
export default function SelfCheckInVisit({ visit, run, onBack, onSuccess }: { visit: CheckInVisit; run: SelfCheckInRun; onBack: () => void; onSuccess: (message: string) => void }) {
  const progress = run.progressOf(visit);
  const status = statusOf(visit, progress);
  // The agent carrying out what staff just clicked. What they decided is saved already.
  const [working, setWorking] = useState<'link' | 'card'>();
  const { first, last, id } = visit;
  const name = `${first} ${last}`;
  const newCard = progress.card === 'new';
  // The copay check-in showed: from the estimate staff approved, or from the new plan. Without one there is no amount, only the desk.
  const amount = amountDue(visit, progress);
  const collected = collectedOf(visit, progress);
  // What the patient did not do alone is never shown as theirs: staff finished it in person.
  const atDesk = progress.helped ? 'Finished at the desk' : undefined;
  const facts: [label: string, value: string | undefined, flagged?: boolean][] = [
    ['Checked in by', checkedInBy(progress) ?? (progress.from && { link: 'Started on the phone link, not finished', tablet: 'Started on the kiosk, not finished' }[progress.from])],
    ['Who they are', progress.from && 'Last name, birth date and phone matched one visit'],
    ['Photo ID', progress.photoId ? 'Photographed. Copy saved in the chart' : atDesk],
    ['Insurance card', progress.card ? (newCard ? 'New card photographed. Coverage checked then and there' : 'Same as on file, photographed') : atDesk, newCard && !progress.cardDecision],
    ...(visit.secondPlan ? [['Second insurance card', progress.card2 ? `${visit.secondPlan}, photographed` : atDesk ?? (progress.from && 'Not photographed'), Boolean(progress.from) && !progress.card2 && !atDesk] as [string, string | undefined, boolean]] : []),
    ...FORMS.map((form): [string, string | undefined, boolean] => {
      const signed = progress.signed?.includes(form.id);
      return [form.name, signed ? 'Signed' : atDesk ?? (progress.from && 'Not signed'), Boolean(progress.from) && !signed && !atDesk];
    }),
    ...(visit.newPatient ? [['New patient forms', progress.intake?.length ? `${progress.intake.length} of ${INTAKE_FORMS.length} filled in${progress.intakeYes?.length ? `. Answered Yes, for a nurse: ${progress.intakeYes.join(' ')}` : ''}` : atDesk ?? (progress.from && 'Not filled in'), Boolean(progress.intakeYes?.length) || (Boolean(progress.from) && (progress.intake?.length ?? 0) < INTAKE_FORMS.length && !atDesk)] as [string, string | undefined, boolean]] : []),
    ['Estimate', visit.estimate ? `${visit.estimate.amount}, approved by ${visit.estimate.approvedBy}` : 'None approved for this visit', !visit.estimate],
    ['Copay collected', collected.copay ?? atDesk, progress.copay === 'desk'],
    ['Balance collected', collected.balance, collected.flagged],
    ['Arrived', progress.arrived ? 'Yes' : progress.from && 'Not yet'],
  ];

  let work: { title: string; steps: string[]; pace: number; onDone: () => void } | undefined;
  if (working === 'link') {
    work = { title: 'Sending the link again', pace: 800, steps: ['Checks that the patient has not opted out', 'Fills in the message and checks that no field is empty', `Texts the link to ${visit.phone}`], onDone: () => { setWorking(undefined); onSuccess(`Link sent to ${name}.`); } };
  } else if (working === 'card') {
    work = { title: 'Replacing the insurance', pace: 800, steps: ['Checks with the plan that the new policy is active', 'Keeps the old policy in the history', `Saves ${CARD_NEW.plan} to the chart of ${name}`], onDone: () => { setWorking(undefined); onSuccess('Insurance on file replaced.'); } };
  } else if (!run.state.opened[id]) {
    work = { title: 'Opening this check-in', pace: 450, steps: ['Loading what the patient did', 'Loading what the agent did'], onDone: () => run.open(id) };
  }

  return (
    <Box sx={visitCardSx}>
      <Box sx={visitHeadSx}>
        <CustomButton variant="outline" sx={buttonMd} onClick={onBack}>Back to list</CustomButton>
        <Typography component="h2" sx={titleSx}>{name}</Typography>
        <Box component="span" sx={quietSx}>
          MRN {visit.mrn} · {formatDate(visit.dob)} · {dayjs(`2000-01-01T${visit.time}`).format(TIME_FORMAT)} · {visit.type} · {visit.location}{visit.later ? ` · ${visit.later}` : ''}
        </Box>
      </Box>
      <Box sx={agentBodySx}>
        <Box component="section" aria-label="What the patient did" sx={agentPanelSx}>
          <Box sx={agentHeadSx}><Typography component="h3" sx={headingSx}>What the patient did</Typography></Box>
          <Box sx={agentScrollSx}>
            <Box component="dl" sx={factsSx}>
              {facts.map(([label, value, flagged]) => <div key={label}><dt>{label}</dt><dd data-flagged={flagged || undefined}>{value ?? '—'}</dd></div>)}
            </Box>
          </Box>
        </Box>

        <Box component="section" aria-label="Self check-in agent" sx={agentPanelSx}>
          <Box sx={agentHeadSx}>
            <Typography component="h3" sx={headingSx}>Self check-in agent</Typography>
            {working ? <AgentPill tone="info" label="Working" /> : <AgentPill {...SELF_CHECK_IN_BADGE[status]} />}
            <Box sx={{ ml: 'auto' }}><TonePill tone="neutral" label="Simulated" /></Box>
          </Box>
          {work ? <Box sx={agentScrollSx}><AgentWorking key={work.title} {...work} /></Box> : (
            <>
              <Box sx={agentScrollSx}>
                <div>
                  <Typography component="h4" sx={titleSx}>{TITLE[status][0]}</Typography>
                  <Typography sx={textSx}>{TITLE[status][1]}</Typography>
                </div>
                {status === 'help' ? <Box sx={noteSx()} role="status"><MaterialSymbol name="warning" size={18} /><div><strong>What went wrong</strong>{progress.help}</div></Box> : null}
                {status === 'unsent' ? <Box sx={noteSx()} role="status"><MaterialSymbol name="warning" size={18} /><div><strong>What went wrong</strong>{progress.unsent} The address is set in Settings &gt; Locations.</div></Box> : null}
                {progress.alone && progress.cardDecision === 'replaced' ? <AgentLookedAt at={progress.looked} undo={UNDO} onLook={() => { run.record(visit, { looked: dayjs().toISOString() }, 'You looked at the insurance the agent replaced'); onSuccess('Marked as looked at.'); }} /> : null}
                {newCard && progress.finished ? (
                  <Box sx={boxSx}>
                    <Typography component="h4" sx={headingSx}>Insurance</Typography>
                    <Box component="dl" sx={factsSx}>
                      <div><dt>On file</dt><dd>{CARD_ON_FILE.plan}, {CARD_ON_FILE.member}</dd></div>
                      <div><dt>On the new card</dt><dd data-flagged={!progress.cardDecision || undefined}>{CARD_NEW.plan}, {CARD_NEW.member}</dd></div>
                      <div><dt>The plan says</dt><dd>New policy is active today. Copay {CARD_NEW.copay}</dd></div>
                    </Box>
                    {progress.cardDecision ? <Box sx={checkedSx}><MaterialSymbol name="check_circle" size={16} />{progress.cardDecision === 'replaced' ? `${progress.alone ? 'The agent' : 'You'} replaced the insurance on file` : 'You kept the insurance on file'}</Box> : null}
                  </Box>
                ) : null}
                {(status === 'arrived' || status === 'approve' || status === 'alone') ? (
                  <Box sx={effectsSx}>
                    <Typography component="h4" sx={headingSx}>Still for a person</Typography>
                    <ul>
                      {visit.procedure ? (
                        <>
                          <li>Clinician: procedure and sedation consent, after the patient&apos;s questions</li>
                          <li>Nurse: last food and drink, medications, and the driver home</li>
                        </>
                      ) : <li>Nurse: call the patient in</li>}
                      {progress.copay === 'desk' ? <li>Front desk: {amount ? `take the ${amount} copay` : 'confirm and take the copay'}</li> : null}
                      {collected.flagged ? <li>Front desk: collect the {visit.balance} balance on the account</li> : null}
                    </ul>
                  </Box>
                ) : null}
                <Box sx={boxSx}>
                  <Typography component="h4" sx={headingSx}>History</Typography>
                  <Box sx={[historySx, { gridTemplateColumns: 'minmax(90px, auto) 1fr' }] as never}>
                    {[...visit.history, ...(run.state.log[id] ?? [])].map(([when, text]) => [<span key={`${when}${text}at`}>{when}</span>, <span key={`${when}${text}`}>{text}</span>])}
                  </Box>
                </Box>
              </Box>
              {status === 'done' ? null : (
                <Box sx={agentFootSx}>
                  {status === 'help' ? <CustomButton sx={buttonMd} onClick={() => { run.record(visit, { helped: true, finished: true, finishedAt: dayjs().format(TIME_FORMAT), arrived: true }, `${DESK_STAFF} finished the check-in with the patient at the desk. Marked Arrived`); onSuccess('Finished at the desk. The patient is marked Arrived.'); }}>Finished at the desk</CustomButton> : null}
                  {status === 'approve' ? (
                    <>
                      <CustomButton sx={buttonMd} onClick={() => { run.record(visit, { cardDecision: 'replaced' }, `You replaced the insurance with ${CARD_NEW.plan}`); setWorking('card'); }}>Replace the insurance</CustomButton>
                      <CustomButton variant="outline" sx={buttonMd} onClick={() => { run.record(visit, { cardDecision: 'kept' }, 'You kept the insurance on file'); onSuccess('Insurance on file kept.'); }}>Keep the one on file</CustomButton>
                    </>
                  ) : null}
                  {progress.alone && progress.cardDecision === 'replaced' ? <CustomButton variant="outline" sx={buttonMd} onClick={() => { run.record(visit, { cardDecision: 'kept' }, 'You put the old insurance back'); onSuccess('The old insurance is on file again.'); }}>{UNDO}</CustomButton> : null}
                  {status === 'unsent' ? <CustomButton sx={buttonMd} onClick={() => { run.record(visit, { unsent: undefined }, 'You fixed the empty field and had the agent send the link'); setWorking('link'); }}>The field is fixed, send the link</CustomButton> : null}
                  {status === 'waiting' ? <CustomButton variant="outline" sx={buttonMd} onClick={() => { run.record(visit, {}, 'You had the agent send the link again'); setWorking('link'); }}>Send the link again</CustomButton> : null}
                  {status === 'ready' || status === 'here' ? <CustomButton sx={buttonMd} onClick={() => { run.record(visit, { arrived: true }, status === 'here' ? 'You saw the patient. Marked Arrived' : 'You marked the patient Arrived'); onSuccess(`${name} is marked Arrived.`); }}>Mark Arrived</CustomButton> : null}
                  {status === 'here' ? <CustomButton variant="outline" sx={buttonMd} onClick={() => { run.record(visit, { here: false }, 'You did not find the patient in the waiting room'); onSuccess('Noted. The patient can tap "I am here" again.'); }}>Not in the waiting room</CustomButton> : null}
                  {status === 'arrived' ? (
                    <CustomButton variant="outline" sx={buttonMd} onClick={() => { run.record(visit, { arrived: false, here: false }, 'You undid Arrived'); onSuccess('Arrived undone.'); }}>Undo Arrived</CustomButton>
                  ) : null}
                </Box>
              )}
            </>
          )}
        </Box>
      </Box>
    </Box>
  );
}
