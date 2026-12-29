import { useState } from 'react';
import { Box, Typography } from '@mui/material';
import { Link } from 'react-router-dom';
import { CustomButton, MaterialSymbol } from '../../../components/common';
import dayjs from '../../../lib/dayjs';
import PermissionGate from '../../auth/components/permission-gate';
import AgentWorking from '../../referrals/components/agent-working';
import { AgentPill, TonePill } from '../../referrals/components/referral-badges';
import { buttonMd } from '../../referrals/components/referral-control-styles';
import { checkedSx, quietSx } from '../../referrals/components/referral-fax-agent-styles';
import { factsSx, noteSx } from '../../schedule/components/coverage-run-styles';
import { matchDecision, needsReferralCheck, phoneKey, referralFaxFor, resultOf, SCREENING_BADGE, screeningBadge, screeningFor, useScreening } from '../hooks/use-screening';
import { isFiled } from '../../referrals/hooks/use-fax-agent';
import type { Lead } from '../types';
import { sectionTitleSx, warningAlertSx } from './lead-details-dialog-styles';
import { CallResultForm } from '../../communication/components/voicemail-agent';
import { AGAIN_AFTER, ALERT_VIA, BACKUP, BACKUP_AFTER, CLINICIAN } from '../../communication/data/voicemail-data';
import { CLINIC, HOLD, shownTime } from '../data/screening-data';
import AgentLookedAt from '../../settings/components/agent-looked-at';
import AgentModeNote from '../../settings/components/agent-mode-note';

/** Takes back what the agent confirmed alone. */
const UNDO = 'Take back the confirmation';

const time = (iso: string | undefined) => dayjs(iso).format('hh:mm A');

/**
 * What the Referral Screening Agent asked and heard, inside the lead. A design on sample requests
 * (`data/screening-data.ts`): nothing is sent, and no visit is booked.
 */
export default function LeadScreening({ lead, onSuccess }: { lead: Lead; onSuccess: (message: string) => void }) {
  const { state, mark, finish, undo } = useScreening();
  // The clinician is writing down what happened on the call-back.
  const [closing, setClosing] = useState(false);
  // The agent carrying out what staff just clicked. What they decided is saved already.
  const [confirming, setConfirming] = useState(false);
  const screening = screeningFor(lead.phone);
  if (!screening) return null;

  const key = phoneKey(lead.phone);
  const { answers, source, office, visit, wants, picked, sentTwice } = screening;
  const result = resultOf(screening);
  const [called, confirmed, reviewed, referral, reached] = [state.called[key], state.confirmed[key], state.reviewed[key], state.referral[key], state.reached[key]];
  const [taken, tried, outcome] = [state.taken[key], state.tried[key], state.results[key]];
  const alone = Boolean(state.alone[key] && confirmed);
  const hmo = needsReferralCheck(answers.plan);
  // The referring office faxes the chart note and hands the same patient the card: the two belong together.
  const onFile = referralFaxFor(screening);
  const match = onFile && matchDecision(onFile.match, { same: state.same[key], other: state.other[key] });
  // The agent never judges an answer or a plan: both checks are a person's, and come before the request is confirmed.
  const waitsFor = [result === 'prompt' && !reviewed && 'a clinician has reviewed the answers', hmo && !referral && 'the referral is checked'].filter(Boolean).join(' and ');
  const open = lead.status === 'new' || lead.status === 'draft';
  const facts: [label: string, value: string | undefined, flagged?: boolean][] = [
    ['Came from', `${source} · ${office}`],
    ['Asked for', visit],
    ['Emergency signs right now', answers.emergency === undefined ? undefined : answers.emergency ? 'Yes' : 'No', answers.emergency],
    ['In the last month', answers.signs && (answers.signs.join(', ') || 'None of the listed signs'), Boolean(answers.signs?.length)],
    ['Colonoscopy before', answers.colonoscopy],
    ['Takes a blood thinner', answers.thinner, answers.thinner === 'Yes'],
    ['Insurance plan', answers.plan],
    picked ? ['Picked a time', `${shownTime(picked)} with ${CLINIC.provider}. Held for ${HOLD}, not booked yet`] : ['Would like to come', wants],
  ];

  let work: { title: string; steps: string[]; pace: number; onDone: () => void } | undefined;
  if (confirming) {
    work = {
      title: 'Confirming the request', pace: 800,
      steps: picked
        ? [`Checks that ${shownTime(picked)} is still open`, 'Keeps the time on the lead until it is converted', `Texts ${lead.firstName} that the time is confirmed`]
        : [`Notes "${wants}" on the lead for the scheduler`, `Texts ${lead.firstName} that the clinic will call with a time`],
      onDone: () => { setConfirming(false); onSuccess(picked ? 'Time confirmed. Convert the lead to put the visit on the schedule.' : 'Request confirmed. Convert the lead to book the visit.'); },
    };
  } else if (!state.opened[key]) {
    work = { title: 'Opening the screening', pace: 450, steps: ['Loading the answers', 'Loading what the agent did'], onDone: () => mark('opened', lead.phone) };
  }

  return (
    <Box component="section" aria-label="Screening">
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1 }}>
        <Typography sx={[sectionTitleSx, { mb: 0 }] as never}>Screening</Typography>
        <AgentPill {...(screeningBadge(lead.phone) ?? SCREENING_BADGE[result])} />
        <Box sx={{ ml: 'auto' }}><TonePill tone="neutral" label="Simulated" /></Box>
      </Box>
      <Box sx={{ mb: 1, '&:empty': { display: 'none' } }}><AgentModeNote agent="screening" name="The screening agent" alone="It confirms the time the patient picked when that time is still open, no answer raised a warning and the plan needs no referral check." still="In this demo staff still convert the lead to a patient." /></Box>
      {work ? <AgentWorking key={work.title} {...work} /> : (
        <Box sx={{ display: 'grid', gap: 1.5 }}>
          {result === 'emergency' ? (
            <Box sx={noteSx()} role="status">
              <MaterialSymbol name="warning" size={18} />
              <div>
                <strong>{called ? 'A clinician reached this person.' : taken ? 'You are calling this person back.' : 'Nobody is calling this person back yet.'}</strong>
                {`At ${time(screening.received)} they said yes to an emergency sign. The page told them to call 911 or the clinic, and the agent saved the lead so there is someone to call. It alerted ${CLINICIAN} at once by ${ALERT_VIA}, the same person who gets an urgent voicemail. With nobody calling back in ${BACKUP_AFTER} minutes the alert goes to ${BACKUP}. After ${AGAIN_AFTER} minutes both are alerted again and an administrator is told.`}
              </div>
            </Box>
          ) : null}
          {result === 'prompt' ? <Box sx={warningAlertSx}><MaterialSymbol name="warning" size={18} /><span>An answer needs a prompt look. A clinician decides what it means; the agent does not.</span></Box> : null}
          {open && result === 'prompt' && !reviewed ? <Box><PermissionGate permission="chart.sign_order"><CustomButton variant="outline" sx={buttonMd} onClick={() => { mark('reviewed', lead.phone); onSuccess('Review noted.'); }}>Clinician: I reviewed the answers</CustomButton></PermissionGate></Box> : null}
          {result === 'incomplete' ? <Box sx={warningAlertSx}><MaterialSymbol name="warning" size={18} /><span>They left the page before sending the request. The agent saved the lead anyway, with the answers so far.</span></Box> : null}
          {open && result === 'incomplete' && !reached ? <Box><CustomButton variant="outline" sx={buttonMd} onClick={() => { mark('reached', lead.phone); onSuccess('Call noted.'); }}>I called to finish the request</CustomButton></Box> : null}
          {onFile && match === 'other' ? <Typography sx={quietSx}>You marked the referral fax from {onFile.fax.from} as another patient. It is not linked to this request.</Typography> : null}
          {onFile && match !== 'other' ? (
            <Typography sx={quietSx}>
              {onFile.match === 'sure'
                ? `Referral fax on file: ${onFile.fax.from} faxed a referral with the same last name and birth date at ${time(onFile.fax.received)}. `
                : match === 'same'
                  ? `You confirmed that the referral fax from ${onFile.fax.from} at ${time(onFile.fax.received)} is for this patient. `
                  : `A referral fax from ${onFile.fax.from} at ${time(onFile.fax.received)} may be for this person: the last name and phone are the same. Check the birth date before you convert. `}
              {match === 'same' && isFiled(onFile.fax) ? 'That fax is filed, so this patient already has a chart: Convert links the request to that chart and does not create a second one. ' : ''}
              <Link to={`/referrals?find=${encodeURIComponent(screening.last)}`}>Open the fax</Link>
            </Typography>
          ) : null}
          {onFile && match === 'open' ? (
            <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
              <CustomButton variant="outline" sx={buttonMd} onClick={() => { mark('same', lead.phone); onSuccess('Linked to the referral fax.'); }}>Same patient: link them</CustomButton>
              <CustomButton variant="outline" sx={buttonMd} onClick={() => { mark('other', lead.phone); onSuccess('Marked as another patient.'); }}>Not the same patient</CustomButton>
            </Box>
          ) : null}
          <Box component="dl" sx={factsSx}>
            {facts.map(([label, value, flagged]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd data-flagged={flagged || undefined}>{value ?? <Box component="span" sx={quietSx}>Not answered</Box>}</dd>
              </div>
            ))}
          </Box>
          {hmo ? <Box sx={warningAlertSx}><MaterialSymbol name="warning" size={18} /><span>Check if this plan needs a referral from the primary care doctor before booking. A doctor&apos;s recommendation is not an insurance referral.</span></Box> : null}
          {open && hmo && !referral ? <Box><CustomButton variant="outline" sx={buttonMd} onClick={() => { mark('referral', lead.phone); onSuccess('Referral check noted.'); }}>I checked the referral</CustomButton></Box> : null}
          {sentTwice ? <Typography sx={quietSx}>Sent twice from the same phone. The agent kept one lead.</Typography> : null}
          {reviewed ? <Box sx={checkedSx}><MaterialSymbol name="check_circle" size={16} />A clinician reviewed the answers at {time(reviewed)}</Box> : null}
          {picked && !confirmed ? <Typography sx={quietSx}>The patient picked this time alone. Only office visits with no warning answer are offered times. If nobody confirms within {HOLD}, the time is offered to others again and the lead stays for a call.</Typography> : null}
          {referral ? <Box sx={checkedSx}><MaterialSymbol name="check_circle" size={16} />You checked the referral at {time(referral)}</Box> : null}
          {reached ? <Box sx={checkedSx}><MaterialSymbol name="check_circle" size={16} />You called at {time(reached)}</Box> : null}
          {taken && !called ? <Box sx={checkedSx}><MaterialSymbol name="check_circle" size={16} />You took the call-back at {time(taken)}. The alerts stopped{tried ? `. No answer at ${time(tried)}` : ''}</Box> : null}
          {called ? <Box sx={checkedSx}><MaterialSymbol name="check_circle" size={16} />You reached them at {time(called)}{outcome ? `: ${outcome.what.toLowerCase()}. ${outcome.note}` : ''}</Box> : null}
          {confirmed ? <Box sx={checkedSx}><MaterialSymbol name="check_circle" size={16} />{alone ? 'The agent' : 'You'} confirmed the {picked ? 'time' : 'request'}{alone ? ' on its own' : ''} at {time(confirmed)}</Box> : null}
          {alone ? <Typography sx={quietSx}>Nobody approved this. The agent runs fully autonomous: no answer raised a warning and the plan needs no referral check.</Typography> : null}
          {alone ? <AgentLookedAt at={state.looked[key]} undo={UNDO} onLook={() => { mark('looked', lead.phone); onSuccess('Marked as looked at.'); }} /> : null}
          {open && alone ? <PermissionGate permission="leads.convert_lead"><Box><CustomButton variant="outline" sx={buttonMd} onClick={() => { undo(lead.phone); onSuccess(`Confirmation taken back. Tell ${lead.firstName} by phone.`); }}>{UNDO}</CustomButton></Box></PermissionGate> : null}
          {confirmed ? <Typography sx={quietSx}>Next: convert the lead to a patient, then {picked ? `put ${shownTime(picked)} on the schedule in` : 'book the visit in'} <Link to="/schedule/appointments">Schedule &gt; Appointments</Link>.</Typography> : null}
          {open && result === 'emergency' && !called && !taken ? (
            <Box sx={{ display: 'grid', gap: 1 }}>
              <PermissionGate permission="chart.sign_order">
                <Box><CustomButton sx={buttonMd} onClick={() => { mark('taken', lead.phone); onSuccess('The call-back is yours. No more alerts go out.'); }}>I will call back</CustomButton></Box>
              </PermissionGate>
              <Typography sx={quietSx}>For a clinician. Call from your own phone or the office phone: GastroEMR does not place or record the call.</Typography>
            </Box>
          ) : null}
          {open && result === 'emergency' && taken && !called && !closing ? (
            <Box sx={{ display: 'grid', gap: 1 }}>
              <PermissionGate permission="chart.sign_order">
                <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: '10px' }}>
                  <CustomButton sx={buttonMd} onClick={() => setClosing(true)}>I reached the person</CustomButton>
                  <CustomButton variant="outline" sx={buttonMd} onClick={() => { mark('tried', lead.phone); onSuccess('Noted. The lead stays open and on top.'); }}>No answer</CustomButton>
                </Box>
              </PermissionGate>
              <Typography sx={quietSx}>Only a clinician closes an emergency lead, with what was decided on the call.</Typography>
            </Box>
          ) : null}
          {closing && !called ? <CallResultForm id={key} where="the lead" onCancel={() => setClosing(false)} onSave={(decided) => { finish(lead.phone, decided); setClosing(false); onSuccess('Saved on the lead, with your name and the time.'); }} /> : null}
          {open && wants && !confirmed ? (
            <PermissionGate permission="leads.convert_lead">
              <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1 }}>
                <CustomButton variant="outline" sx={buttonMd} disabled={Boolean(waitsFor)} onClick={() => { mark('confirmed', lead.phone); setConfirming(true); }}>{picked ? 'Confirm the time' : 'Confirm the request'}</CustomButton>
                {waitsFor ? <Box component="span" sx={quietSx}>Once {waitsFor}.</Box> : null}
              </Box>
            </PermissionGate>
          ) : null}
          <Typography sx={quietSx}>Sample questions. The clinic&apos;s clinician writes the final ones and decides which answers are urgent.</Typography>
        </Box>
      )}
    </Box>
  );
}
