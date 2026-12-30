import { useState } from 'react';
import { Box, Typography } from '@mui/material';
import { CustomButton, MaterialSymbol } from '../../../components/common';
import dayjs from '../../../lib/dayjs';
import { formatDateTime } from '../../../lib/formatters';
import PermissionGate from '../../auth/components/permission-gate';
import AgentWorking from '../../referrals/components/agent-working';
import { AgentPill, TonePill } from '../../referrals/components/referral-badges';
import { buttonMd } from '../../referrals/components/referral-control-styles';
import {
  agentFootSx, agentHeadSx, agentPanelSx, agentScrollSx, boxSx, checkedSx, effectsSx, headingSx, quietSx, textSx, titleSx,
} from '../../referrals/components/referral-fax-agent-styles';
import { noteSx } from '../../schedule/components/coverage-run-styles';
import AgentLookedAt from '../../settings/components/agent-looked-at';
import AgentModeNote from '../../settings/components/agent-mode-note';
import {
  LATE_FEE, LATE_WITHIN_HOURS, LOOK_AHEAD_DAYS, PICK_WITHIN, REVIEW_AFTER_HOURS, REVIEW_EVERY_DAYS, REVIEW_HOURS, SLOTS_OFFERED, reviewText, slotLabel, type TextThread,
} from '../data/text-agent-data';
import { TEXT_BADGE, aiCalled, moveSteps, pickedSlot, reviewDue, type TextRun, type TextStatus } from '../hooks/use-text-agent';
import { textBubbleSx, turnsSx } from './voicemail-styles';

/** Takes back a move the agent made alone. */
const UNDO = 'Put the first visit back and call';

const WHO = { practice: 'Practice', agent: 'Agent', patient: 'Patient', call: 'AI call' };

const TITLE: Record<TextStatus, string> = {
  approve: 'The patient picked a new time',
  waiting: 'Waiting for the patient to pick',
  alone: 'The agent moved this visit on its own',
  moved: 'Visit moved',
  person: 'The agent left this to a person',
  call: 'Call task for the front desk',
  closed: 'Closed',
  scheduled: 'A review request is scheduled',
  sent: 'Review request sent',
  held: 'No review request for this visit',
  reply: 'The patient replied to the review request',
  failed: 'The review request could not be sent',
};

/** The texts of a thread, oldest first, as the patient saw them. */
export function TextThreadMessages({ thread, movedAt }: { thread: TextThread; movedAt?: string }) {
  const email = thread.kind === 'review' && thread.via === 'Email';
  // Approving a move texts the confirmation: shown here once it is done.
  const messages = movedAt && thread.kind === 'reschedule'
    ? [...thread.messages, { from: 'practice' as const, text: `Your visit is moved to ${pickedSlot(thread)}. See you then.`, at: movedAt }]
    : thread.messages;
  return (
    <Box component="section" aria-label="Messages" sx={agentPanelSx}>
      <Box sx={agentScrollSx}>
        <Box sx={boxSx}>
          <Typography component="h3" sx={headingSx}>Messages</Typography>
          {messages.length ? (
            <Box component="ul" sx={turnsSx}>
              {messages.map(({ from, text, at }) => <li key={at + text} data-who={from}><span>{WHO[from]} · {dayjs(at).format('hh:mm A')}</span>{text}</li>)}
            </Box>
          ) : <Typography sx={textSx}>Nothing was sent to this patient.</Typography>}
          <Typography sx={quietSx}>{email ? 'A sample email. It says nothing about the visit, and its link at the bottom stops these emails.' : 'Sample messages. No text says why the patient is seen. STOP ends every text from the practice.'}</Typography>
        </Box>
      </Box>
    </Box>
  );
}

/**
 * The agent beside a text thread: the Rescheduling Agent for a patient who cannot come, or the review request after a
 * visit. A design on sample threads (`data/text-agent-data.ts`): nothing is sent and no visit is moved.
 */
export default function TextThreadAgent({ thread, status, run, onSuccess }: { thread: TextThread; status: TextStatus; run: TextRun; onSuccess: (message: string) => void }) {
  const { id, patient, mrn, phone, why } = thread;
  const [moving, setMoving] = useState(false);
  const reschedule = thread.kind === 'reschedule' ? thread : undefined;
  const review = thread.kind === 'review' ? thread : undefined;
  const first = patient.split(' ')[0];
  const moved = status === 'moved' || status === 'alone';
  const byAiCall = aiCalled(thread);
  const fee = reschedule?.fee;

  return (
    <Box component="section" aria-label={reschedule ? 'Rescheduling agent' : 'Review request'} sx={agentPanelSx}>
      <Box sx={agentHeadSx}>
        <Typography component="h3" sx={headingSx}>{reschedule ? 'Rescheduling agent' : 'Review request'}</Typography>
        {moving ? <AgentPill tone="info" label="Moving" /> : <AgentPill {...TEXT_BADGE[status]} />}
        <Box sx={{ ml: 'auto' }}><TonePill tone="neutral" label="Simulated" /></Box>
        {reschedule ? <AgentModeNote agent="reschedule" name="The rescheduling agent" alone="It moves an office visit to the time the patient picked with no approval, when the new time is with the same provider, is still open and is not within 2 hours of the first visit. A late cancellation fee is charged to the card on file in the same step. A procedure and a reply about symptoms still go to a person." /> : null}
      </Box>
      {moving && reschedule ? (
        <Box sx={agentScrollSx}>
          <AgentWorking title="Moving the visit" steps={moveSteps(reschedule)} pace={900} onDone={() => { run.mark('moved', id); setMoving(false); onSuccess(`Visit moved. ${first} was texted.`); }} />
        </Box>
      ) : (
        <>
          <Box sx={agentScrollSx} key={status}>
            <div>
              <Typography component="h4" sx={titleSx}>{TITLE[status]}</Typography>
              <Typography sx={quietSx}>{thread.visit}{thread.later ? ` · ${thread.later}` : ''}</Typography>
            </div>
            <Typography sx={textSx}>{why}</Typography>
            {moved && run.state.alone[id] ? (
              <>
                <Typography sx={textSx}>Nobody approved this. The agent runs fully autonomous: it is an office visit with the same provider, the new time was still open, and the first visit was more than 2 hours away.</Typography>
                <AgentLookedAt at={run.state.looked[id]} undo={UNDO} onLook={() => { run.mark('looked', id); onSuccess('Marked as looked at.'); }} />
              </>
            ) : null}

            {reschedule?.person ? (
              <Box sx={noteSx()} role="status">
                <MaterialSymbol name="warning" size={18} />
                <div><strong>A task is open for the {reschedule.person.to.toLowerCase()}.</strong>{reschedule.person.reason}</div>
              </Box>
            ) : null}

            {reschedule ? (
              <Box sx={boxSx}>
                <Typography component="h4" sx={headingSx}>Booked now</Typography>
                <Typography sx={moved ? [textSx, { textDecoration: 'line-through' }] as never : textSx}>{slotLabel(reschedule.visitAt)}</Typography>
                {moved ? <Box sx={checkedSx}><MaterialSymbol name="check_circle" size={16} />Moved to {pickedSlot(reschedule)}</Box>
                  : <Typography sx={quietSx}>{status === 'call' || status === 'closed' ? 'This visit was not moved. Move or cancel it from the Schedule after the call.' : 'This visit stays booked until a new time is confirmed, so the patient is never left with none.'}</Typography>}
              </Box>
            ) : null}

            {reschedule?.offered && !moved ? (
              <Box sx={boxSx}>
                <Typography component="h4" sx={headingSx}>The {SLOTS_OFFERED} times the agent texted</Typography>
                <Box component="ul" sx={{ m: 0, p: 0, listStyle: 'none', display: 'grid', gap: '6px', fontSize: 14 }}>
                  {reschedule.offered.map((iso, at) => (
                    <Box component="li" key={iso} sx={at === reschedule.picked ? checkedSx : textSx}>
                      {at === reschedule.picked ? <MaterialSymbol name="check_circle" size={16} /> : null}{at + 1}) {slotLabel(iso)}{at === reschedule.picked ? ` · picked by the patient${byAiCall ? ' on the AI call' : ''}` : ''}
                    </Box>
                  ))}
                </Box>
                <Typography sx={quietSx}>The next open times in {LOOK_AHEAD_DAYS} days with the same provider and visit type. {status === 'waiting' ? `With no pick in ${PICK_WITHIN} the agent calls the patient and offers the times by phone.` : status === 'approve' ? 'The picked time is held until staff decide.' : 'No time is held any more.'}</Typography>
              </Box>
            ) : null}

            {reschedule && byAiCall ? (
              <Box sx={boxSx}>
                <Typography component="h4" sx={headingSx}>AI call</Typography>
                <Typography sx={textSx}>The agent called {first} and offered the times by phone, because no time was picked by text in {PICK_WITHIN}. {reschedule.picked === undefined ? 'No time was picked on the call, so the front desk have a call task.' : 'A time was picked on the call, so the front desk have no call task.'}</Typography>
                <Typography sx={quietSx}>This call was made by the agent, not by staff.</Typography>
              </Box>
            ) : null}

            {fee ? (
              <Box sx={boxSx}>
                <Typography component="h4" sx={headingSx}>Late cancellation fee: ${LATE_FEE}</Typography>
                <Typography sx={textSx}>The patient asked to change less than {LATE_WITHIN_HOURS} hours before the visit. {fee.card
                  ? (moved ? 'The card on file was charged through the payment company.' : 'A card is on file. It is charged through the payment company when the visit is moved.')
                  : fee.paid === 'link' ? 'No card is on file. The agent texted a payment link and the patient paid.'
                    : fee.paid === 'phone' ? 'No card is on file. The agent called and took the card by phone.'
                      : 'No card is on file. The agent texted a payment link. The visit is moved when the fee is paid.'}</Typography>
                <Typography sx={quietSx}>The EMR keeps no card number. The practice sets the amount.</Typography>
              </Box>
            ) : null}

            {status === 'approve' && reschedule ? (
              <Box sx={effectsSx}>
                <Typography component="h4" sx={headingSx}>When you approve</Typography>
                <ul>{moveSteps(reschedule).map((step) => <li key={step}>{step}</li>)}</ul>
              </Box>
            ) : null}

            {status === 'call' || status === 'person' ? (
              <Box sx={effectsSx}>
                <Typography component="h4" sx={headingSx}>Call {patient} on <Box component="a" href={`tel:${phone.replace(/\D/g, '')}`} sx={{ color: 'inherit' }}>{phone}</Box></Typography>
                <Typography sx={quietSx}>A staff call, not an AI call. The same task is in Task Management. Move or cancel the visit from the Schedule after the call.</Typography>
              </Box>
            ) : null}

            {review && status === 'scheduled' ? (
              <Box sx={boxSx}>
                <Typography component="h4" sx={headingSx}>{review.via} to {review.via === 'Email' ? review.email : phone} on {formatDateTime(reviewDue(review))}</Typography>
                <Box sx={textBubbleSx}>{reviewText(first, review.via)}</Box>
              </Box>
            ) : null}
            {review && status === 'held' ? <Typography sx={textSx}>{review.held ?? 'Review requests are turned off for the practice. Nothing goes out for this visit.'}</Typography> : null}
            {review?.failed ? <Typography sx={textSx}>{review.failed}</Typography> : null}
            {status === 'reply' ? (
              <Box sx={noteSx()} role="status">
                <MaterialSymbol name="warning" size={18} />
                <div><strong>A task is open for the practice manager.</strong>The agent sends nothing more to this patient. A person answers, by phone.</div>
              </Box>
            ) : null}
            {review ? (
              <Box sx={effectsSx}>
                <Typography component="h4" sx={headingSx}>How review requests work</Typography>
                <ul>
                  <li>Sent {REVIEW_AFTER_HOURS} hours after the visit is checked out, between {REVIEW_HOURS}. A later visit is asked the next morning.</li>
                  <li>Every patient gets the same words, whatever happened at the visit.</li>
                  <li>The front desk can remove the review link for one patient at check-out. It applies to that visit only.</li>
                  <li>By text when the patient agreed to texts, otherwise by email. Contact limit: one request in {REVIEW_EVERY_DAYS} days.</li>
                  <li>Not sent when a complication is recorded for the visit, after a procedure with sedation, to a patient who opted out, or for a visit that was not checked out.</li>
                  <li>The switch below the list turns review requests off for the whole practice. It needs the permission for agent settings.</li>
                  <li>A text that fails is tried once more, then shown as "Could not send". No email follows the same day.</li>
                </ul>
              </Box>
            ) : (
              <Box sx={effectsSx}>
                <Typography component="h4" sx={headingSx}>How rescheduling works</Typography>
                <ul>
                  <li>With no pick by text in {PICK_WITHIN} the agent calls the patient and offers the times by phone. The front desk get a call task only when no time is picked on the AI call.</li>
                  <li>A change less than {LATE_WITHIN_HOURS} hours before the visit adds the practice&apos;s late cancellation fee, now ${run.state.lateFee ?? LATE_FEE}.</li>
                  <li>Card on file: charged through the payment company when the visit is moved. The EMR keeps no card number.</li>
                  <li>No card on file: the agent texts a payment link, or calls and takes the card by phone. The visit is moved when the fee is paid.</li>
                  <li>With no open time in {LOOK_AHEAD_DAYS} days the agent texts "Our staff will call you" and opens a call task.</li>
                  <li>A reply it cannot read gets one "Reply R if you cannot come" text, then a call task.</li>
                  <li>"Just cancel" is a call task. The agent never cancels a visit alone.</li>
                  <li>A procedure is never moved by text. A reply about symptoms goes to the nurse.</li>
                  <li>STOP ends every text, and the front desk calls instead.</li>
                </ul>
              </Box>
            )}

            <Box sx={boxSx}>
              <Typography component="h4" sx={headingSx}>Chart</Typography>
              <Typography sx={textSx}>{patient}, MRN {mrn}. {review ? `Visit checked out ${formatDateTime(review.checkedOut)}.` : 'The reply came from the number on the chart.'}</Typography>
            </Box>
          </Box>
          {status === 'approve' ? (
            <Box sx={agentFootSx}>
              <PermissionGate permission="schedule.book_appointment">
                <CustomButton sx={buttonMd} onClick={() => setMoving(true)}>Approve and move visit</CustomButton>
              </PermissionGate>
              <CustomButton variant="outline" sx={buttonMd} onClick={() => { run.mark('byPhone', id); onSuccess('Call task created. The visit was not moved.'); }}>Call instead</CustomButton>
            </Box>
          ) : null}
          {moved && run.state.alone[id] ? (
            <Box sx={agentFootSx}>
              <PermissionGate permission="schedule.book_appointment">
                <CustomButton variant="outline" sx={buttonMd} onClick={() => { run.undo(id); onSuccess('The first visit is booked again. Call task created.'); }}>{UNDO}</CustomButton>
              </PermissionGate>
            </Box>
          ) : null}
          {status === 'waiting' ? (
            <Box sx={agentFootSx}>
              <CustomButton variant="outline" sx={buttonMd} onClick={() => { run.mark('byPhone', id); onSuccess('Call task created.'); }}>Call instead</CustomButton>
            </Box>
          ) : null}
          {status === 'call' || status === 'person' || status === 'reply' ? (
            <Box sx={agentFootSx}>
              <CustomButton sx={buttonMd} onClick={() => { run.mark('closed', id); onSuccess('Closed.'); }}>I reached the patient</CustomButton>
            </Box>
          ) : null}
        </>
      )}
    </Box>
  );
}
