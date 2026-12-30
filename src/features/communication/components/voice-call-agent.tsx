import { useState } from 'react';
import { Box, Typography } from '@mui/material';
import { Link } from 'react-router-dom';
import { CustomButton, MaterialSymbol } from '../../../components/common';
import dayjs from '../../../lib/dayjs';
import { formatDate } from '../../../lib/formatters';
import PermissionGate from '../../auth/components/permission-gate';
import AgentWorking from '../../referrals/components/agent-working';
import { AgentPill, TonePill } from '../../referrals/components/referral-badges';
import { buttonMd } from '../../referrals/components/referral-control-styles';
import {
  agentFootSx, agentHeadSx, agentPanelSx, agentScrollSx, boxSx, checkedSx, effectsSx, headingSx, historySx, quietSx, textSx, titleSx,
} from '../../referrals/components/referral-fax-agent-styles';
import { factsSx, noteSx } from '../../schedule/components/coverage-run-styles';
import AgentLookedAt from '../../settings/components/agent-looked-at';
import AgentModeNote from '../../settings/components/agent-mode-note';
import { HOLD_FOR, SLOTS_OFFERED, URGENT_BACKUP, slotLabel, type VoiceCall } from '../data/voice-calls-data';
import { CALL_BADGE, callHistory, confirmSteps, confirmText, pickedSlot, type CallStatus, type VoiceRun } from '../hooks/use-voice-calls';
import { textBubbleSx, turnsSx } from './voicemail-styles';

const time = (iso: string | undefined) => dayjs(iso).format('hh:mm A');
const length = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;

const TITLE: Record<CallStatus, string> = {
  hold: 'A time is held for this caller',
  alone: 'The agent booked this visit on its own',
  booked: 'Visit booked',
  released: 'Call-back task created',
  task: 'Call-back task created',
  closed: 'Closed',
  transferred: 'Transferred to a live person',
  urgent: 'Transferred to a clinician at once',
  answered: 'Question answered',
  billing: 'Task for billing: update the chart',
  updated: 'Chart updated',
};

/** Takes back what the agent booked alone. */
const UNDO = 'Cancel the visit and call back';
/** Takes back a member ID the agent put on the chart alone. */
const UNDO_UPDATE = 'Put the old details back';

/** What was said on the call, turn by turn, and the details the agent heard. */
export function VoiceCallTranscript({ call }: { call: VoiceCall }) {
  const facts: [label: string, value: string][] = [
    ['Name', call.name], ['Date of birth', call.dob && formatDate(call.dob)], ['Called from', call.phone], ['Calling about', call.reason],
  ];
  return (
    <Box component="section" aria-label="What was said" sx={agentPanelSx}>
      <Box sx={agentScrollSx}>
        <Box sx={boxSx}>
          <Typography component="h3" sx={headingSx}>What was said</Typography>
          <Box component="ul" sx={turnsSx}>
            {call.lines.map(({ who, text }) => <li key={text} data-who={who}><span>{who === 'agent' ? 'Agent' : 'Caller'}</span>{text}</li>)}
          </Box>
          <Typography sx={quietSx}>Sample call, {length(call.seconds)} long. The caller is told at the start that an automated assistant answers and that the call is recorded. The recording and this text are deleted after 30 days. The row in this list stays.</Typography>
        </Box>
        <Box component="dl" sx={factsSx}>
          {facts.map(([label, value]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd data-flagged={!value || undefined}>{value || 'Not said'}</dd>
            </div>
          ))}
        </Box>
      </Box>
    </Box>
  );
}

/**
 * The Voice Agent beside the call. A design on sample calls (`data/voice-calls-data.ts`): nothing is booked or sent,
 * and no task is made anywhere else.
 */
export default function VoiceCallAgent({ call, status, run, onSuccess }: { call: VoiceCall; status: CallStatus; run: VoiceRun; onSuccess: (message: string) => void }) {
  const { id, name, phone, summary, why, chart, match, insurance, offered, picked, visit, lead, to, toDo = [] } = call;
  // The agent carrying out what staff just clicked. What they decided is saved already.
  const [booking, setBooking] = useState(false);
  const calling = status === 'task' || status === 'released';
  const booked = !insurance && (status === 'booked' || status === 'alone');
  // The agent put the member ID on the chart alone, and staff have not taken it back.
  const updatedAlone = Boolean(insurance && run.state.updated[id] && run.state.alone[id] && !run.state.released[id]);

  return (
    <Box component="section" aria-label="Voice agent" sx={agentPanelSx}>
      <Box sx={agentHeadSx}>
        <Typography component="h3" sx={headingSx}>Voice agent</Typography>
        {booking ? <AgentPill tone="info" label="Booking" /> : <AgentPill {...CALL_BADGE[status]} />}
        <Box sx={{ ml: 'auto' }}><TonePill tone="neutral" label="Simulated" /></Box>
        <AgentModeNote agent="voice" name="The voice agent" alone="It books the time the caller picked with no approval, for an existing patient whose name and birth date match one chart, when the time is still open and the plan needs no referral check. It puts a new member ID on the chart by the same rule. A caller with no chart still waits for staff." />
      </Box>
      {booking ? (
        <Box sx={agentScrollSx}>
          <AgentWorking title="Booking the visit" steps={confirmSteps(call)} pace={900} onDone={() => { run.mark('booked', id); setBooking(false); onSuccess(`Visit booked. ${name} was texted.`); }} />
        </Box>
      ) : (
        <>
          <Box sx={agentScrollSx} key={status}>
            <div>
              <Typography component="h4" sx={titleSx}>{insurance && status === 'alone' ? 'The agent updated the chart on its own' : TITLE[status]}</Typography>
              {visit ? <Typography sx={quietSx}>{visit}</Typography> : null}
            </div>
            <Box sx={boxSx}>
              <Typography component="h4" sx={headingSx}>Summary</Typography>
              <Typography sx={textSx}>{summary}</Typography>
            </Box>
            <Typography sx={textSx}>{why}</Typography>
            {insurance ? (
              <Box sx={boxSx}>
                <Typography component="h4" sx={headingSx}>What the caller gave</Typography>
                <Box component="ul" sx={{ m: 0, p: 0, listStyle: 'none', display: 'grid', gap: '6px', fontSize: 14 }}>
                  {insurance.map((line) => <Box component="li" key={line} sx={textSx}>{line}</Box>)}
                </Box>
                {status === 'billing' ? <Typography sx={quietSx}>The agent changed nothing on the chart. Billing update it from the task.</Typography> : null}
                {status === 'updated' ? <Box sx={checkedSx}><MaterialSymbol name="check_circle" size={16} />The new member ID is on the chart</Box> : null}
                <Typography sx={quietSx}>Suggested default: with staff, billing update the chart. Fully autonomous, the agent updates it alone only when the name and birth date match one chart.</Typography>
              </Box>
            ) : null}
            {updatedAlone ? (
              <>
                <Typography sx={textSx}>Nobody approved this. The agent runs fully autonomous: the name and birth date match one chart.</Typography>
                <AgentLookedAt at={run.state.looked[id]} undo={UNDO_UPDATE} onLook={() => { run.mark('looked', id); onSuccess('Marked as looked at.'); }} />
              </>
            ) : null}
            {booked && run.state.alone[id] ? (
              <>
                <Typography sx={textSx}>Nobody approved this. The agent runs fully autonomous: the name and birth date match one chart and the time was still open.</Typography>
                <AgentLookedAt at={run.state.looked[id]} undo={UNDO} onLook={() => { run.mark('looked', id); onSuccess('Marked as looked at.'); }} />
              </>
            ) : null}

            {status === 'urgent' ? (
              <Box sx={noteSx()} role="status">
                <MaterialSymbol name="warning" size={18} />
                <div>
                  <strong>{to} took the call after {call.seconds} seconds.</strong>
                  {`If nobody answers within 30 seconds the call goes to ${URGENT_BACKUP}. Outside opening hours the caller is told to call 911 and both are alerted. The agent never judges how serious it is.`}
                </div>
              </Box>
            ) : null}

            {offered ? (
              <Box sx={boxSx}>
                <Typography component="h4" sx={headingSx}>The {SLOTS_OFFERED} times the agent offered</Typography>
                <Box component="ul" sx={{ m: 0, p: 0, listStyle: 'none', display: 'grid', gap: '6px', fontSize: 14 }}>
                  {offered.map((iso, at) => (
                    <Box component="li" key={iso} sx={at === picked ? checkedSx : textSx}>
                      {at === picked ? <MaterialSymbol name="check_circle" size={16} /> : null}{slotLabel(iso)}{at === picked ? ' · picked by the caller' : ''}
                    </Box>
                  ))}
                </Box>
                {status === 'hold' ? <Typography sx={quietSx}>Held for {HOLD_FOR}. The caller was told it is not booked until it is confirmed. Nobody else can book it meanwhile.</Typography> : null}
                {picked === undefined ? <Typography sx={quietSx}>The caller took none of them. The agent does not offer a second round.</Typography> : null}
              </Box>
            ) : null}

            {status === 'hold' || booked ? (
              <Box sx={boxSx}>
                <Typography component="h4" sx={headingSx}>{booked ? `Sent to ${phone}` : `Text to ${phone} when you confirm`}</Typography>
                <Box sx={textBubbleSx}>{confirmText(call)}</Box>
              </Box>
            ) : null}
            {status === 'hold' ? (
              <Box sx={effectsSx}>
                <Typography component="h4" sx={headingSx}>When you confirm</Typography>
                <ul>{confirmSteps(call).map((step) => <li key={step}>{step}</li>)}</ul>
              </Box>
            ) : null}
            {booked ? <Box sx={checkedSx}><MaterialSymbol name="check_circle" size={16} />Booked for {pickedSlot(call)}</Box> : null}

            {calling ? (
              <Box sx={effectsSx}>
                <Typography component="h4" sx={headingSx}>Call {name || 'the caller'} on <Box component="a" href={`tel:${phone.replace(/\D/g, '')}`} sx={{ color: 'inherit' }}>{phone}</Box></Typography>
                <ul>{(toDo.length ? toDo : ['Offer another time for the visit']).map((item) => <li key={item}>{item}</li>)}</ul>
                <Typography sx={quietSx}>The same task is in Task Management for the front desk.</Typography>
              </Box>
            ) : null}

            {lead ? (
              <Box sx={boxSx}>
                <Typography sx={textSx}>{name} is in Leads, with the birth date, the number and the plan named on the call{status === 'hold' ? ', and the held time' : ''}. {status === 'booked' ? 'The lead was converted to a patient when the visit was booked.' : 'No chart exists until staff convert the lead.'}</Typography>
                <PermissionGate permission="leads.view_leads">
                  <Box component={Link} to="/leads/active" sx={{ justifySelf: 'start', fontSize: 14, fontWeight: 600, color: 'primary.main' }}>Open Leads</Box>
                </PermissionGate>
              </Box>
            ) : null}

            <Box sx={boxSx}>
              <Typography component="h4" sx={headingSx}>Chart</Typography>
              <Typography sx={textSx}>{match ? `${match.name}, MRN ${match.mrn}. ` : ''}{chart}</Typography>
            </Box>
            <Box sx={boxSx}>
              <Typography component="h4" sx={headingSx}>History</Typography>
              <Box sx={historySx}>
                {callHistory(call, run.state).map(({ at, text }) => [<span key={`${text}at`}>{time(at)}</span>, <span key={text}>{text}</span>])}
              </Box>
            </Box>
          </Box>
          {status === 'hold' ? (
            <Box sx={agentFootSx}>
              <PermissionGate permission="schedule.book_appointment">
                <CustomButton sx={buttonMd} onClick={() => setBooking(true)}>Confirm and book</CustomButton>
              </PermissionGate>
              <PermissionGate permission="schedule.book_appointment">
                <CustomButton variant="outline" sx={buttonMd} onClick={() => { run.mark('released', id); onSuccess('Time released. Call-back task created.'); }}>Release the time and call back</CustomButton>
              </PermissionGate>
            </Box>
          ) : null}
          {booked && run.state.alone[id] ? (
            <Box sx={agentFootSx}>
              <PermissionGate permission="schedule.book_appointment">
                <CustomButton variant="outline" sx={buttonMd} onClick={() => { run.undo(id); onSuccess('Visit cancelled. Call-back task created.'); }}>{UNDO}</CustomButton>
              </PermissionGate>
            </Box>
          ) : null}
          {calling ? (
            <Box sx={agentFootSx}>
              <CustomButton sx={buttonMd} onClick={() => { run.mark('closed', id); onSuccess('Call closed.'); }}>I reached the caller</CustomButton>
            </Box>
          ) : null}
          {status === 'billing' ? (
            <Box sx={agentFootSx}>
              <CustomButton sx={buttonMd} onClick={() => { run.mark('updated', id); onSuccess('Chart updated. Task closed.'); }}>I updated the chart</CustomButton>
            </Box>
          ) : null}
          {updatedAlone ? (
            <Box sx={agentFootSx}>
              <CustomButton variant="outline" sx={buttonMd} onClick={() => { run.undoUpdate(id); onSuccess('Old details put back. The task for billing is open again.'); }}>{UNDO_UPDATE}</CustomButton>
            </Box>
          ) : null}
        </>
      )}
    </Box>
  );
}
