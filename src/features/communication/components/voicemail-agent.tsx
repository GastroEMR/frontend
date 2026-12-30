import { useState, type ReactNode } from 'react';
import { Box, Typography } from '@mui/material';
import { Link } from 'react-router-dom';
import { CustomButton, CustomLabel, CustomSelect, CustomTextArea, MaterialSymbol } from '../../../components/common';
import dayjs from '../../../lib/dayjs';
import PermissionGate from '../../auth/components/permission-gate';
import AgentWorking from '../../referrals/components/agent-working';
import { AgentPill, TonePill } from '../../referrals/components/referral-badges';
import { buttonMd } from '../../referrals/components/referral-control-styles';
import {
  agentFootSx, agentHeadSx, agentPanelSx, agentScrollSx, boxSx, checkedSx, effectsSx, headingSx, historySx, quietSx, textSx, titleSx,
} from '../../referrals/components/referral-fax-agent-styles';
import { noteSx } from '../../schedule/components/coverage-run-styles';
import { AGAIN_AFTER, ALERT_VIA, BACKUP, BACKUP_AFTER, CATEGORY, CLINICIAN, OUTCOMES, type Voicemail } from '../data/voicemail-data';
import { closeLock, sendSteps, textFor, VOICEMAIL_BADGE, voicemailHistory, type CallResult, type VoicemailRun, type VoicemailStatus } from '../hooks/use-voicemail';
import { textBubbleSx } from './voicemail-styles';
import AgentLookedAt from '../../settings/components/agent-looked-at';
import AgentModeNote from '../../settings/components/agent-mode-note';

const time = (iso: string | undefined) => dayjs(iso).format('hh:mm A');

/** For a text the agent sent alone: it cannot be taken back. */
const CALL_TOO = 'Call the patient as well';

const WRITE_STEPS = [
  'Writing out the recording',
  'Checking for anything urgent',
  'Working out who is calling and what they need',
  "Looking for the patient's chart",
  'Preparing the one follow-up',
];

const TITLE: Record<Exclude<VoicemailStatus, 'working'>, string> = {
  urgent: 'A clinician has to call back now',
  accepted: 'You are calling this patient back',
  review: 'A text is ready to send',
  person: 'The agent left this to a person',
  taken: 'You took this message',
  callback: 'Call-back task created',
  failed: 'The agent could not finish',
  lead: 'Lead created',
  alone: 'The agent sent this text on its own',
  sent: 'Text sent',
  done: 'Closed',
};

/** What the agent did or proposes, in the words that fit where the message stands. */
function Outcome({ voicemail, status, run }: { voicemail: Voicemail; status: Exclude<VoicemailStatus, 'working'>; run: VoicemailRun }) {
  const { id, phone, name, toDo = [], failed, action } = voicemail;
  const { state } = run;
  const missed = state.missed[id];
  const calling = ['urgent', 'accepted', 'person', 'taken', 'callback', 'failed'].includes(status);
  const raised = Boolean(state.raised[id]);
  const sent = status === 'sent' || status === 'alone';
  return (
    <>
      {sent && state.alone[id] ? (
        <>
          <Typography sx={textSx}>Nobody approved this. The agent runs fully autonomous: the caller matches one chart, the number is on it, and nothing in the message is urgent.</Typography>
          <AgentLookedAt at={state.looked[id]} undo={CALL_TOO} onLook={() => run.mark('looked', id)} />
        </>
      ) : null}
      {status === 'urgent' ? (
        <Box sx={noteSx()} role="status">
          <MaterialSymbol name="warning" size={18} />
          <div>
            <strong>Nobody is calling this patient back yet.</strong>
            {`The agent alerted ${CLINICIAN} at once, by ${ALERT_VIA}. ${BACKUP} is alerted after ${BACKUP_AFTER} minutes. After ${AGAIN_AFTER} minutes both are alerted again and an administrator is told. The message stays on top of the list until a clinician takes the call-back.`}
          </div>
        </Box>
      ) : null}
      {status === 'failed' ? <Box sx={noteSx()} role="status"><MaterialSymbol name="warning" size={18} /><div><strong>The text was not delivered</strong>{failed} The agent did not try another number.</div></Box> : null}
      {(status === 'callback' && action === 'task') || status === 'failed' ? (
        <Box sx={checkedSx}>
          <MaterialSymbol name="check_circle" size={16} />
          <span>The agent opened a call-back task for the front desk. <PermissionGate permission="tasks.view_tasks"><Link to="/task-management">Open Task Management</Link></PermissionGate></span>
        </Box>
      ) : null}
      {calling ? (
        <Box sx={effectsSx}>
          <Typography component="h4" sx={headingSx}>Call {name || 'the caller'} on <Box component="a" href={`tel:${phone.replace(/\D/g, '')}`} sx={{ color: 'inherit' }}>{phone}</Box></Typography>
          {/* Written for the first category; once staff call it urgent, the call itself comes first. */}
          <ul>{(raised ? ['Ask about the urgent part first', ...toDo] : toDo.length ? toDo : ['Offer to book or move the visit']).map((item) => <li key={item}>{item}</li>)}</ul>
          {/* The EHR has no phone line: the call happens outside it, and only what is recorded here is known. */}
          <Typography sx={quietSx}>Call from your own phone or the office phone. On a mobile, tap the number. GastroEMR does not place or record the call, so record here what happened.</Typography>
        </Box>
      ) : null}
      {missed && calling ? <Typography sx={textSx}>You called at {time(missed)} and nobody answered. This stays open until someone reaches the caller.</Typography> : null}
      {status === 'review' || sent ? (
        <Box sx={boxSx}>
          <Typography component="h4" sx={headingSx}>{sent ? `Sent to ${phone}` : `Text to ${phone}`}</Typography>
          <Box sx={textBubbleSx}>{textFor(voicemail)}</Box>
          <Typography sx={quietSx}>The text never says what the call was about. The link opens the visit request page: the patient asks for a time and gets a text when it is confirmed.</Typography>
        </Box>
      ) : null}
      {status === 'review' ? (
        <Box sx={effectsSx}>
          <Typography component="h4" sx={headingSx}>When you approve</Typography>
          <ul>{sendSteps(voicemail).map((step) => <li key={step}>{step}</li>)}</ul>
        </Box>
      ) : null}
      {status === 'lead' ? (
        <Box sx={boxSx}>
          <Typography sx={textSx}>{name} is in Leads, with the birth date, the number and the message. The agent also opened a call-back task for the front desk. The call is recorded on the lead. No chart exists until staff convert the lead.</Typography>
          <PermissionGate permission="leads.view_leads">
            <Box component={Link} to="/leads/active" sx={{ justifySelf: 'start', fontSize: 14, fontWeight: 600, color: 'primary.main' }}>Open Leads</Box>
          </PermissionGate>
        </Box>
      ) : null}
      {status === 'done' ? <Box sx={checkedSx}><MaterialSymbol name="check_circle" size={16} />You reached the caller at {time(state.closed[id])}</Box> : null}
      {status === 'done' && run.results[id] ? (
        <Box sx={boxSx}>
          <Typography component="h4" sx={headingSx}>{run.results[id]?.what}</Typography>
          <Typography sx={textSx}>{run.results[id]?.note}</Typography>
          <Typography sx={quietSx}>Saved to the chart as a phone note, with your name and the time.</Typography>
        </Box>
      ) : null}
    </>
  );
}

/**
 * What a clinician decided on the call-back to an urgent caller. Without it the message cannot be closed. An emergency
 * lead uses the same form: it has no chart yet, so its note stays on the lead.
 */
export function CallResultForm({ id, where = 'the chart', onSave, onCancel }: { id: string; where?: string; onSave: (result: CallResult) => void; onCancel: () => void }) {
  const [what, setWhat] = useState<string>(OUTCOMES[0]);
  const [note, setNote] = useState('');
  const [tried, setTried] = useState(false);
  const lock = closeLock(note);
  return (
    <Box sx={boxSx}>
      <Typography component="h4" sx={headingSx}>What happened on the call</Typography>
      <Box>
        <CustomLabel label="What you decided" />
        <CustomSelect name={`call-result-${id}`} placeholder="Select" ariaLabel="What you decided" value={what} items={OUTCOMES.map((item) => ({ value: item, label: item }))} enableDeselect={false} searchable={false} onChange={(event) => setWhat(event.target.value as string)} />
      </Box>
      <Box>
        <CustomLabel label={`Note for ${where}`} />
        <CustomTextArea name={`call-note-${id}`} placeholder="What the patient said and what you told them" ariaLabel={`Note for ${where}`} minRow={3} value={note} hasError={tried && Boolean(lock)} errorMessage={tried ? lock : undefined} onChange={(event) => setNote(event.target.value)} />
      </Box>
      <Box sx={{ display: 'flex', gap: '10px' }}>
        <CustomButton sx={buttonMd} onClick={() => { setTried(true); if (!lock) onSave({ what, note: note.trim() }); }}>Save and close</CustomButton>
        <CustomButton variant="outline" sx={buttonMd} onClick={onCancel}>Cancel</CustomButton>
      </Box>
      <Typography sx={quietSx}>Sample list. The clinic&apos;s clinician sets the final one.</Typography>
    </Box>
  );
}

/** The buttons for where the message stands. */
function Buttons({ voicemail, status, run, onSend, onRaise, onResult, onSuccess }: {
  voicemail: Voicemail;
  status: VoicemailStatus;
  run: VoicemailRun;
  onSend: () => void;
  onRaise: () => void;
  /** Opens the form for what was decided on an urgent call-back. */
  onResult: () => void;
  onSuccess: (message: string) => void;
}) {
  const { id } = voicemail;
  const mark = (what: Parameters<VoicemailRun['mark']>[0], message: string) => {
    run.mark(what, id);
    onSuccess(message);
  };
  let main: ReactNode = null;
  if (status === 'urgent') {
    main = (
      <>
        <PermissionGate permission="chart.sign_order">
          <CustomButton sx={buttonMd} onClick={() => mark('accepted', 'The call-back is yours. No more alerts go out.')}>I will call back</CustomButton>
        </PermissionGate>
        <Box component="span" sx={quietSx}>For a clinician. Nobody is on the line: this is a recorded message.</Box>
      </>
    );
  } else if (status === 'accepted') {
    main = (
      <>
        <PermissionGate permission="chart.sign_order">
          <CustomButton sx={buttonMd} onClick={onResult}>I reached the caller</CustomButton>
        </PermissionGate>
        <PermissionGate permission="chart.sign_order">
          <CustomButton variant="outline" sx={buttonMd} onClick={() => mark('missed', 'Noted. The voicemail stays open.')}>No answer</CustomButton>
        </PermissionGate>
        <Box component="span" sx={quietSx}>Only a clinician closes an urgent message.</Box>
      </>
    );
  } else if (status === 'callback' || status === 'taken' || status === 'failed') {
    main = (
      <>
        <CustomButton sx={buttonMd} onClick={() => mark('closed', 'Voicemail closed.')}>I reached the caller</CustomButton>
        <CustomButton variant="outline" sx={buttonMd} onClick={() => mark('missed', 'Noted. The voicemail stays open.')}>No answer</CustomButton>
      </>
    );
  } else if (status === 'review') {
    main = (
      <>
        <PermissionGate permission="communications.send_message">
          <CustomButton sx={buttonMd} onClick={onSend}>Approve and send text</CustomButton>
        </PermissionGate>
        <CustomButton variant="outline" sx={buttonMd} onClick={() => mark('byPhone', 'Call-back task created. No text was sent.')}>Call instead</CustomButton>
      </>
    );
  } else if ((status === 'sent' || status === 'alone') && run.state.alone[id]) {
    main = <CustomButton variant="outline" sx={buttonMd} onClick={() => { run.callToo(id); onSuccess('Call-back task created.'); }}>{CALL_TOO}</CustomButton>;
  } else if (status === 'person') {
    main = <CustomButton sx={buttonMd} onClick={() => mark('taken', 'This voicemail is with you.')}>Take this message</CustomButton>;
  }
  return (
    <Box sx={agentFootSx}>
      {main}
      {status === 'urgent' || status === 'accepted' || status === 'done' ? null : (
        <Box sx={{ ml: 'auto' }}><CustomButton variant="outline" sx={buttonMd} onClick={onRaise}>Mark as urgent</CustomButton></Box>
      )}
    </Box>
  );
}

/**
 * The Voicemail Intake Agent beside the message. A design on sample messages (`data/voicemail-data.ts`): nothing is
 * sent, and no task is made anywhere else.
 */
export default function VoicemailAgent({ voicemail, status, run, onSuccess }: {
  voicemail: Voicemail;
  status: VoicemailStatus;
  run: VoicemailRun;
  onSuccess: (message: string) => void;
}) {
  const { id, category, why, chart, match, lines } = voicemail;
  const { state, mark } = run;
  // The agent carrying out what staff just clicked. What they decided is saved already.
  const [working, setWorking] = useState<'sending' | 'alerting'>();
  const [closing, setClosing] = useState(false);
  const raised = Boolean(state.raised[id]);

  let work: { title: string; steps: string[]; pace?: number; onDone: () => void } | undefined;
  if (status === 'working') {
    work = { title: 'Writing out this message', steps: WRITE_STEPS, pace: 900, onDone: () => { mark('read', id); mark('opened', id); } };
  } else if (working) {
    work = {
      title: working === 'sending' ? 'Sending the text' : 'Alerting the clinician',
      steps: working === 'sending' ? sendSteps(voicemail) : ['Stopping every other follow-up', `Alerting ${CLINICIAN} by app notification and text`, `Setting the alert for ${BACKUP} in ${BACKUP_AFTER} minutes`],
      pace: 900,
      onDone: () => {
        setWorking(undefined);
        onSuccess(working === 'sending' ? `Text sent to ${voicemail.name}.` : `${CLINICIAN} was alerted.`);
      },
    };
  } else if (!state.opened[id]) {
    work = { title: 'Opening this message', steps: ['Loading the recording', 'Loading what the agent did'], pace: 450, onDone: () => mark('opened', id) };
  }

  return (
    <Box component="section" aria-label="Voicemail agent" sx={agentPanelSx}>
      <Box sx={agentHeadSx}>
        <Typography component="h3" sx={headingSx}>Voicemail agent</Typography>
        {working ? <AgentPill tone="info" label={working === 'sending' ? 'Sending' : 'Alerting'} /> : <AgentPill {...VOICEMAIL_BADGE[status]} />}
        <Box sx={{ ml: 'auto' }}><TonePill tone="neutral" label="Simulated" /></Box>
        <AgentModeNote agent="voicemail" name="The voicemail agent" alone="It texts the booking link with no approval when the caller's number is on the matching chart, and never for an urgent message." />
      </Box>
      {work || status === 'working' ? (
        <Box sx={agentScrollSx}>{work ? <AgentWorking key={work.title} {...work} /> : null}</Box>
      ) : (
        <>
          <Box sx={agentScrollSx} key={`${status}${lines.length}`}>
            <div>
              <Typography component="h4" sx={titleSx}>{TITLE[status]}</Typography>
              <Typography sx={quietSx}>{raised ? 'Marked urgent by you' : `Sorted as: ${CATEGORY[category]}`}</Typography>
            </div>
            <Typography sx={textSx}>{raised ? 'You heard something urgent, so the agent stopped its own follow-up. No text goes to an urgent caller.' : why}</Typography>
            <Outcome voicemail={voicemail} status={status} run={run} />
            {closing && status === 'accepted' ? <CallResultForm id={id} onCancel={() => setClosing(false)} onSave={(result) => { run.close(id, result); setClosing(false); onSuccess('Voicemail closed. The phone note is on the chart.'); }} /> : null}
            <Box sx={boxSx}>
              <Typography component="h4" sx={headingSx}>Chart</Typography>
              <Typography sx={textSx}>{match ? `${match.name}, MRN ${match.mrn}. ` : ''}{chart}</Typography>
            </Box>
            <Box sx={boxSx}>
              <Typography component="h4" sx={headingSx}>History</Typography>
              <Box sx={historySx}>
                {voicemailHistory(voicemail, state, run.results[id]).map(({ at, text }) => [<span key={`${at}${text}at`}>{time(at)}</span>, <span key={`${at}${text}`}>{text}</span>])}
              </Box>
            </Box>
          </Box>
          {closing && status === 'accepted' ? null : <Buttons
            voicemail={voicemail}
            status={status}
            run={run}
            onSuccess={onSuccess}
            onResult={() => setClosing(true)}
            onSend={() => { mark('sent', id); setWorking('sending'); }}
            onRaise={() => { mark('raised', id); setWorking('alerting'); }}
          />}
        </>
      )}
    </Box>
  );
}
