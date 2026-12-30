import { useState } from 'react';
import { Box, Typography } from '@mui/material';
import { Link, useNavigate } from 'react-router-dom';
import { CustomButton, MaterialSymbol } from '../../../components/common';
import dayjs from '../../../lib/dayjs';
import { DATE_FORMAT, formatDate, formatDateTime, TIME_FORMAT } from '../../../lib/formatters';
import PermissionGate from '../../auth/components/permission-gate';
import AgentWorking from '../../referrals/components/agent-working';
import { AgentPill, TonePill } from '../../referrals/components/referral-badges';
import { buttonMd } from '../../referrals/components/referral-control-styles';
import {
  agentBodySx, agentFootSx, agentHeadSx, agentPanelSx, agentScrollSx, boxSx, checkedSx, effectsSx, headingSx, historySx, quietSx, textSx, titleSx,
} from '../../referrals/components/referral-fax-agent-styles';
import { CLEARANCE_DAYS, HOSPITAL_PLACE, packetFor, PREP_STEPS, PROCEDURE_PLACE, PROCEDURES, REPLY_DAYS, type ProcedureOrder } from '../data/procedure-orders-data';
import { authOf, clearanceOf, feeStateOf, isCleared, ORDER_BADGE, orderHistory, packetOf, reminderTimes, type OrdersRun, type OrderStatus } from '../hooks/use-procedure-orders';
import AgentLookedAt from '../../settings/components/agent-looked-at';
import { factsSx, noteSx, visitCardSx, visitHeadSx } from './coverage-run-styles';

/** Takes back times the agent sent alone. */
const UNDO = 'Withdraw the times and call';

const TITLE: Record<OrderStatus, [title: string, text: string]> = {
  clearance: ['Not ready to offer times', 'The agent does not look for a time until the clinician check and the insurance check are clear. Nothing goes to the patient before that.'],
  person: ['The agent stopped and needs a person', 'It does not book or send anything until someone has looked at this.'],
  failed: ['The agent could not finish', 'The text with the times was not delivered. Nothing is booked, and the times are still open.'],
  ready: ['Times are ready to send', 'Check the room, the provider and the days to prepare. The patient can book only the times you send, and is told the pre-procedure fee with them.'],
  alone: ['The agent sent the times on its own', 'Nobody approved this. The agent runs fully autonomous: the clinician check and the insurance check were clear and the times were still free. Now the patient picks one.'],
  offered: ['Waiting for the patient to pick', `If there is no answer in ${REPLY_DAYS} days, the front desk gets a call task.`],
  noreply: ['No reply, so someone needs to call', 'The offered times are still open. The link still works if the patient picks one now.'],
  answer: ['An answer needs a clinician', 'The patient answered a packet question in a way a clinician has to read before the visit. The agent never answers it, and does not move or cancel the visit.'],
  prep: ['Booked, but the patient has not confirmed the prep', 'The agent knows what the patient ticked and answered on their page, not what they read. Nothing is answered yet. A procedure without the prep is cancelled on the day, so the agent asked a nurse to call.'],
  booked: ['The patient picked a time', 'It is on the schedule. The patient pays the pre-procedure fee on their page.'],
};

const sendSteps = ({ phone, type }: ProcedureOrder) => ['Checks that every time is still free', `Texts a private link to ${phone}, with no health details`, `Tells the patient on the page about the pre-procedure fee of $${PROCEDURES[type].fee}`, `Asks the front desk to call if there is no reply in ${REPLY_DAYS} days`];

/** One order: the checks before a time can be offered, and what the agent did or left to staff. */
export default function ProcedureOrderDetail({ order, run, onBack, onSuccess }: { order: ProcedureOrder; run: OrdersRun; onBack: () => void; onSuccess: (message: string) => void }) {
  const progress = run.progressOf(order);
  const times = run.timesOf(order);
  const status = run.statusOf(order);
  const packet = packetOf(progress, packetFor(order.type));
  const clearance = clearanceOf(order, progress);
  const navigate = useNavigate();
  // The agent carrying out what staff just clicked. What they decided is saved already.
  const [working, setWorking] = useState<'finding' | 'sending'>();
  const { id, name, type, risks, provider } = order;
  const authorization = authOf(order, progress);
  const ordered = dayjs().subtract(order.orderedDaysAgo, 'day').format(DATE_FORMAT);
  const inDays = (days: number) => dayjs().add(days, 'day').format('YYYY-MM-DD');
  const { prepDays, minutes } = PROCEDURES[type];
  const cleared = isCleared(order, progress);
  const sentAlone = Boolean(progress.alone) && (status === 'alone' || status === 'offered');
  const fee = feeStateOf(progress);

  const clear = (what: 'medical' | 'insurance', text: string) => {
    // An authorization found on file has dates, and the times stay inside them.
    run.record(order, { [what]: dayjs().toISOString(), ...(what === 'insurance' ? { authUntil: inDays(30) } : {}) }, text);
    if (cleared.medical || cleared.insurance) setWorking('finding');
    else onSuccess('Check cleared.');
  };
  const send = (text: string) => {
    run.record(order, { offered: times.map((slot) => slot.id), offeredAt: dayjs().toISOString(), failed: false }, text);
    setWorking('sending');
  };

  let work: { title: string; steps: string[]; pace: number; onDone: () => void } | undefined;
  if (working === 'finding') {
    work = {
      title: 'Finding open times', pace: 800, onDone: () => { setWorking(undefined); onSuccess('The clinician check and the insurance check are clear.'); },
      steps: [`Looks at where ${provider} is each day: ${PROCEDURE_PLACE} or ${HOSPITAL_PLACE.split(',')[0]}, never clinic hours`, 'Looks for a free procedure room', `Leaves ${prepDays} days to prepare`, authorization ? `Stays inside the authorization, until ${formatDate(authorization.until)}` : 'Checks that no authorization is needed'],
    };
  } else if (working === 'sending') {
    work = { title: 'Sending the times', pace: 800, steps: sendSteps(order), onDone: () => { setWorking(undefined); onSuccess(`Times sent to ${name}.`); } };
  } else if (!run.state.opened[id]) {
    work = { title: 'Opening this order', pace: 450, steps: ['Loading the order', 'Loading what the agent did'], onDone: () => run.open(id) };
  }

  const stopped = progress.stopped ?? (authorization ? `${type} needs ${prepDays} days to prepare, and the authorization ends on ${formatDate(authorization.until)}. Ask the plan to extend it.` : 'No open time fits this order.');

  return (
    <Box sx={visitCardSx}>
      <Box sx={visitHeadSx}>
        <CustomButton variant="outline" sx={buttonMd} onClick={onBack}>Back to list</CustomButton>
        <Typography component="h2" sx={titleSx}>{name}</Typography>
        <Box component="span" sx={quietSx}>MRN {order.mrn} · {formatDate(order.dob)} · {type} · {provider}{order.later ? ` · ${order.later}` : ''}</Box>
      </Box>
      <Box sx={agentBodySx}>
        <Box component="section" aria-label="Order and checks" sx={agentPanelSx}>
          <Box sx={agentHeadSx}><Typography component="h3" sx={headingSx}>Order and checks</Typography></Box>
          <Box sx={agentScrollSx}>
            <Box component="dl" sx={factsSx}>
              <div><dt>Reason</dt><dd>{order.reason}</dd></div>
              <div><dt>Ordered</dt><dd>{ordered}, {provider}</dd></div>
              <div><dt>Sedation</dt><dd>{order.sedation}</dd></div>
              <div><dt>Needs</dt><dd>{minutes} min, {prepDays} days to prepare</dd></div>
              <div><dt>Plan</dt><dd>{order.payer}</dd></div>
              <div><dt>Pre-procedure fee</dt><dd data-flagged={fee === 'unpaid' || undefined}>${PROCEDURES[type].fee}. {fee === 'paid' ? `Paid by the patient, ${formatDateTime(progress.feePaid)}` : fee === 'unpaid' ? 'Not paid yet' : fee === 'told' ? 'Told to the patient with the times' : 'Not told yet: it goes out with the times'}<Box component="span" sx={{ display: 'block', fontSize: 12, fontWeight: 400 }}>Set by the practice for each procedure. Sample amount.</Box></dd></div>
            </Box>

            <Box sx={boxSx}>
              <Typography component="h4" sx={headingSx}>Clinician check</Typography>
              {risks.length ? <Box component="ul" sx={{ m: 0, pl: 2.5, fontSize: 14 }}>{risks.map((risk) => <li key={risk}>{risk}</li>)}</Box> : null}
              {cleared.medical ? (
                <Box sx={checkedSx}><MaterialSymbol name="check_circle" size={16} />{progress.medical ? `Cleared by you, ${formatDateTime(progress.medical)}` : `No risk found in the chart. Cleared by ${provider} with the order, ${ordered}`}</Box>
              ) : (
                <>
                  <Typography sx={quietSx}>Only a clinician can decide on these. The agent found them in the chart and stopped.</Typography>
                  {progress.stopped || work ? null : (
                    <PermissionGate permission="chart.sign_order">
                    <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
                      <CustomButton variant="outline" sx={buttonMd} onClick={() => clear('medical', 'A clinician cleared the clinician check')}>Clinician: clear the clinician check</CustomButton>
                      <CustomButton variant="outline" sx={buttonMd} onClick={() => { run.record(order, { stopped: 'A clinician wants to see the patient before this procedure is scheduled.' }, 'A clinician asked for a visit first'); onSuccess('Order stopped. A visit is needed first.'); }}>Needs a visit first</CustomButton>
                    </Box>
                    </PermissionGate>
                  )}
                </>
              )}
            </Box>

            <Box sx={boxSx}>
              <Typography component="h4" sx={headingSx}>Insurance check</Typography>
              <Box component="dl" sx={factsSx}>
                <div><dt>Plan accepted</dt><dd>Yes</dd></div>
                <div><dt>In network</dt><dd>{order.payer.startsWith('Self pay') ? 'Not applicable' : 'Yes'}</dd></div>
                <div><dt>Authorization</dt><dd data-flagged={(!cleared.insurance || (status === 'person' && !progress.stopped)) || undefined}>{authorization ? `${authorization.number}, until ${formatDate(authorization.until)}` : order.insurance ? 'Missing' : 'Not needed'}</dd></div>
              </Box>
              {cleared.insurance ? (
                <Box sx={checkedSx}><MaterialSymbol name="check_circle" size={16} />{progress.insurance ? `Cleared by you, ${formatDateTime(progress.insurance)}` : `Cleared by Taylor Quinn, ${ordered}`}</Box>
              ) : (
                <>
                  <Typography sx={textSx}>{order.insurance}.</Typography>
                  <Typography sx={quietSx}>This clears by itself when the fax agent files the approval.</Typography>
                  {work ? null : <Box><CustomButton variant="outline" sx={buttonMd} onClick={() => clear('insurance', 'You cleared the insurance check: authorization on file')}>The authorization is on file</CustomButton></Box>}
                </>
              )}
            </Box>
          </Box>
        </Box>

        <Box component="section" aria-label="Procedure scheduling agent" sx={agentPanelSx}>
          <Box sx={agentHeadSx}>
            <Typography component="h3" sx={headingSx}>Procedure scheduling agent</Typography>
            {working ? <AgentPill tone="info" label="Working" /> : <AgentPill {...ORDER_BADGE[status]} />}
            <Box sx={{ ml: 'auto' }}><TonePill tone="neutral" label="Simulated" /></Box>
          </Box>
          {work ? <Box sx={agentScrollSx}><AgentWorking key={work.title} {...work} /></Box> : (
            <>
              <Box sx={agentScrollSx}>
                <div>
                  <Typography component="h4" sx={titleSx}>{TITLE[status][0]}</Typography>
                  <Typography sx={textSx}>{TITLE[status][1]}</Typography>
                </div>
                {sentAlone ? <AgentLookedAt at={progress.looked} undo={UNDO} onLook={() => { run.record(order, { looked: dayjs().toISOString() }, 'You looked at the times the agent sent'); onSuccess('Marked as looked at.'); }} /> : null}
                {status === 'person' ? <Box sx={noteSx()} role="status"><MaterialSymbol name="warning" size={18} /><div><strong>Why it stopped</strong>{stopped}</div></Box> : null}
                {status === 'failed' ? <Box sx={noteSx()} role="status"><MaterialSymbol name="warning" size={18} /><div><strong>Why it could not finish</strong>The phone company reported that {order.phone} does not take texts. Check the number with the patient, or call.</div></Box> : null}
                {status === 'prep' ? <Box sx={noteSx()} role="status"><MaterialSymbol name="warning" size={18} /><div><strong>Call {name}</strong>{order.phone}. Go through the prep sheet and the ride home.</div></Box> : null}
                {['person', 'noreply', 'failed', 'prep'].includes(status) ? (
                  <Box sx={checkedSx}>
                    <MaterialSymbol name="check_circle" size={16} />
                    <span>The agent opened a task for the {status === 'prep' ? 'nurse' : 'front desk'}{order.task && !run.state.log[id] ? <>: <Box component={Link} to="/task-management" sx={{ fontWeight: 600, color: 'inherit' }}>{order.task}</Box></> : null}</span>
                  </Box>
                ) : null}
                {clearance?.late ? <Box sx={noteSx()} role="status"><MaterialSymbol name="warning" size={18} /><div><strong>The {clearance.from.toLowerCase()} clearance is still open</strong>It was due {formatDate(clearance.due)}. The agent opened a task for the nurse to get it. It does not move or cancel the visit: a clinician decides that.</div></Box> : null}
                {progress.billingAsked ? (
                  <Box sx={noteSx(Boolean(progress.billingDone))} role="status">
                    <MaterialSymbol name={progress.billingDone ? 'check_circle' : 'warning'} size={18} />
                    <div><strong>{progress.billingDone ? 'Billing answered the patient' : 'A question for billing'}</strong>The patient asked about their insurance benefits: &quot;{progress.billingAsked}&quot;. The agent could not answer it from the insurance check, so it opened a task for billing.</div>
                    {progress.billingDone ? null : <CustomButton variant="outline" sx={buttonMd} onClick={() => { run.record(order, { billingDone: dayjs().toISOString() }, 'Billing answered the patient\'s question'); onSuccess('Question marked as answered.'); }}>Billing answered</CustomButton>}
                  </Box>
                ) : null}
                {status === 'noreply' ? <Box sx={noteSx()} role="status"><MaterialSymbol name="warning" size={18} /><div><strong>Call {name}</strong>{order.phone}. Offer the times below, or ask when suits.</div></Box> : null}
                {progress.booked ? (
                  <Box component="dl" sx={factsSx}>
                    <div><dt>When</dt><dd>{dayjs(progress.booked.start).format(`ddd, ${DATE_FORMAT}, ${TIME_FORMAT}`)}</dd></div>
                    <div><dt>Where</dt><dd>{progress.booked.place}, {progress.booked.room}</dd></div>
                    <div><dt>Prep instructions</dt><dd data-flagged={!progress.prepRead || undefined}>{progress.prepRead ? 'Confirmed by the patient, or explained by phone' : 'Not confirmed yet'}</dd></div>
                    <div><dt>Packet</dt><dd data-flagged={packet.flagged.length > 0 && !progress.packetRead || undefined}>{packet.done} of {packet.total} done{packet.flagged.length ? `. Answered ${packet.flagged[0].flag} to: ${packet.flagged.map(({ text }) => text).join(' ')}` : ''}{progress.packetRead ? ' Read by a clinician' : ''}</dd></div>
                    {progress.packet?.words ? <div><dt>In their own words</dt><dd>{progress.packet.words}</dd></div> : null}
                    <div><dt>Prep steps</dt><dd>{progress.prepDone?.length ?? 0} of {PREP_STEPS[type].length} ticked by the patient</dd></div>
                    {order.followUp ? <div><dt>{order.followUp.type}</dt><dd data-flagged={progress.followUp === 'call' || undefined}>{progress.followUp === 'call' ? 'The patient will arrange it later. Task for the front desk' : progress.followUp ? `${dayjs(progress.followUp).format(`ddd, ${DATE_FORMAT}, ${TIME_FORMAT}`)}, ${order.followUp.place}. Booked by the patient with the procedure` : `Offered with the procedure, ${order.followUp.days} days after. Not picked yet`}</dd></div> : null}
                    {clearance ? <div><dt>Outside clearance</dt><dd data-flagged={clearance.late || undefined}>{clearance.from}: {clearance.received ? `received ${formatDateTime(clearance.received)}` : `not received. Due ${formatDate(clearance.due)}, ${CLEARANCE_DAYS} working days before`}</dd></div> : null}
                    <div><dt>Prep reminders</dt><dd>{reminderTimes(progress.booked.start).map((at) => dayjs(at).format(`ddd ${TIME_FORMAT}`)).join(', ')}<Box component="span" sx={{ display: 'block', fontSize: 12, fontWeight: 400 }}>3 days, 1 day and 12 hours before. Sent only between 8:00 AM and 8:00 PM, so one that falls in the night goes out the evening before.</Box></dd></div>
                    <div><dt>Privacy and insurance forms</dt><dd>Go with the check-in link, the day before</dd></div>
                    <div><dt>Procedure and sedation consent</dt><dd>Signed with the clinician on the day. The agent never collects it</dd></div>
                  </Box>
                ) : times.length && status !== 'clearance' && status !== 'person' ? (
                  <Box sx={boxSx}>
                    <Typography component="h4" sx={headingSx}>{progress.offered ? 'Times sent' : 'Times to send'}</Typography>
                    <Box component="dl" sx={factsSx}>
                      {times.map((slot) => <div key={slot.id}><dt>{dayjs(slot.start).format(`ddd, ${DATE_FORMAT}`)}</dt><dd>{dayjs(slot.start).format(TIME_FORMAT)}, {slot.place}, {slot.room}</dd></div>)}
                    </Box>
                    {authorization && times.length < 3 ? <Typography sx={quietSx}>Only {times.length} fit before the authorization ends on {formatDate(authorization.until)}.</Typography> : null}
                  </Box>
                ) : null}
                {status === 'ready' ? (
                  <Box sx={effectsSx}>
                    <Typography component="h4" sx={headingSx}>When you send</Typography>
                    <ul>{sendSteps(order).map((step) => <li key={step}>{step}</li>)}</ul>
                  </Box>
                ) : null}
                <Box sx={boxSx}>
                  <Typography component="h4" sx={headingSx}>History</Typography>
                  <Box sx={[historySx, { gridTemplateColumns: 'minmax(90px, auto) 1fr' }] as never}>
                    {orderHistory(order, run.state.log[id]).map(([when, text]) => [<span key={`${when}${text}at`}>{when}</span>, <span key={`${when}${text}`}>{text}</span>])}
                  </Box>
                </Box>
              </Box>
              {status === 'clearance' ? null : (
                <Box sx={agentFootSx}>
                  {status === 'person' && progress.stopped ? <CustomButton variant="outline" sx={buttonMd} onClick={() => { run.record(order, { stopped: undefined, offered: undefined, offeredAt: undefined }, 'You asked the agent to look again'); onSuccess('The agent is looking again.'); }}>Look for times again</CustomButton> : null}
                  {status === 'person' && !progress.stopped ? <CustomButton variant="outline" sx={buttonMd} onClick={() => { run.record(order, { authUntil: inDays(45), offered: undefined, offeredAt: undefined }, 'You recorded that the plan extended the authorization'); setWorking('finding'); }}>The plan extended the authorization</CustomButton> : null}
                  {status === 'ready' ? <CustomButton sx={buttonMd} onClick={() => send('You approved the times and the agent sent them')}>Approve and send times</CustomButton> : null}
                  {status === 'ready' ? (
                    <CustomButton
                      variant="outline"
                      sx={buttonMd}
                      onClick={() => {
                        // The patient is still in the office: they pick on the tablet and leave with a date. No text goes out.
                        run.record(order, { offered: times.map((slot) => slot.id), offeredAt: dayjs().toISOString(), failed: false }, 'You approved the times and opened them on the office tablet. No text was sent');
                        navigate(`/pick-a-time?order=${id}&at=office`);
                      }}
                    >
                      Patient is here: pick on the tablet
                    </CustomButton>
                  ) : null}
                  {clearance && !clearance.received ? <CustomButton variant="outline" sx={buttonMd} onClick={() => { run.record(order, { clearanceAt: dayjs().toISOString() }, `You recorded that the ${clearance.from.toLowerCase()} clearance arrived`); onSuccess('Clearance recorded.'); }}>The clearance arrived</CustomButton> : null}
                  {status === 'failed' ? <CustomButton sx={buttonMd} onClick={() => send('You checked the number. The agent sent the times again')}>I checked the number, send again</CustomButton> : null}
                  {status === 'answer' ? <PermissionGate permission="chart.sign_order"><CustomButton sx={buttonMd} onClick={() => { run.record(order, { packetRead: dayjs().toISOString() }, 'A clinician read the flagged answer'); onSuccess('Answer marked as read by a clinician.'); }}>Clinician: I read the answer</CustomButton></PermissionGate> : null}
                  {status === 'prep' ? <CustomButton sx={buttonMd} onClick={() => { run.record(order, { prepRead: true }, 'You went through the prep with the patient by phone'); onSuccess('Prep marked as explained.'); }}>I went through the prep by phone</CustomButton> : null}
                  {status === 'alone' || status === 'offered' || status === 'noreply' ? <Link to={`/pick-a-time?order=${id}`}><CustomButton sx={buttonMd}>Open the patient page</CustomButton></Link> : null}
                  {sentAlone ? <CustomButton variant="outline" sx={buttonMd} onClick={() => { run.record(order, { offered: undefined, offeredAt: undefined, stopped: 'You withdrew the times the agent sent. The link has ended. Call the patient.' }, 'You withdrew the times the agent sent'); onSuccess('Times withdrawn. Call the patient.'); }}>{UNDO}</CustomButton> : null}
                  {status === 'noreply' ? <CustomButton variant="outline" sx={buttonMd} onClick={() => send('You called. The agent sent the times again')}>I called, send them again</CustomButton> : null}
                  {status === 'booked' || status === 'prep' || status === 'answer' ? <Link to={`/schedule/appointments?date=${dayjs(progress.booked?.start).format('YYYY-MM-DD')}`}><CustomButton sx={buttonMd}>See it in Appointments</CustomButton></Link> : null}
                </Box>
              )}
            </>
          )}
        </Box>
      </Box>
    </Box>
  );
}
