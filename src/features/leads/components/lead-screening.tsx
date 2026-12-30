import { useState, type ChangeEvent } from 'react';
import { Box, Typography } from '@mui/material';
import { Link } from 'react-router-dom';
import { CustomButton, MaterialSymbol } from '../../../components/common';
import dayjs from '../../../lib/dayjs';
import AgentWorking from '../../referrals/components/agent-working';
import { AgentPill, TonePill } from '../../referrals/components/referral-badges';
import { buttonMd } from '../../referrals/components/referral-control-styles';
import { checkedSx, quietSx } from '../../referrals/components/referral-fax-agent-styles';
import { factsSx } from '../../schedule/components/coverage-run-styles';
import { callBy, callDue, matchDecision, needsReferralCheck, phoneKey, reachOutsFor, referralFaxFor, resultOf, SCREENING_BADGE, screeningBadge, screeningFor, useScreening } from '../hooks/use-screening';
import { isFiled } from '../../referrals/hooks/use-fax-agent';
import type { Lead } from '../types';
import { sectionTitleSx, warningAlertSx } from './lead-details-dialog-styles';
import { CALL_WITHIN_HOURS, REACH_OUTS, shownTime } from '../data/screening-data';

const time = (iso: string | undefined) => dayjs(iso).format('hh:mm A');
const dayTime = (iso: string) => dayjs(iso).format('MMM D, hh:mm A');
/** What a reach-out can end in. Booking itself is done by converting the lead. */
const REACH_RESULTS = ['Reached, will book', 'No answer', 'No answer, voicemail left', 'No answer, text sent', 'Wrong number'];

/**
 * What the Website lead agent asked and heard, inside the lead, and the calls staff made about it. No answer makes a
 * lead urgent: every lead is called within 24 hours, and each reach-out is saved as 1st, 2nd or 3rd. A design on sample
 * requests (`data/screening-data.ts`): nothing is sent, and no visit is booked.
 */
export default function LeadScreening({ lead, onSuccess }: { lead: Lead; onSuccess: (message: string) => void }) {
  const { state, mark, reachOut } = useScreening();
  const [reachResult, setReachResult] = useState(REACH_RESULTS[0]);
  const screening = screeningFor(lead.phone);
  if (!screening) return null;

  const key = phoneKey(lead.phone);
  const { answers, source, office, visit, wants, appointment, sentTwice } = screening;
  const result = resultOf(screening);
  const referral = state.referral[key];
  const reachOuts = reachOutsFor(lead.phone, state);
  const due = callDue(screening, reachOuts.length);
  const hmo = needsReferralCheck(answers.plan);
  // The referring office faxes the chart note and hands the same patient the card: the two belong together.
  const onFile = referralFaxFor(screening);
  const match = onFile && matchDecision(onFile.match, { same: state.same[key], other: state.other[key] });
  const open = lead.status === 'new' || lead.status === 'draft';
  const facts: [label: string, value: string | undefined, flagged?: boolean][] = [
    ['Came from', `${source} · ${office}`],
    ['Asked for', visit],
    ['Reason for the visit', answers.reasons && (answers.reasons.join(', ') || 'Not given')],
    ['Colonoscopy before', answers.colonoscopy],
    ['Takes a blood thinner', answers.thinner],
    ['Insurance plan', answers.plan],
    ['Would like to come', wants],
    ...(appointment ? [['Appointment', `${shownTime(appointment)}, booked by the front desk`] as [string, string]] : []),
  ];

  const work = state.opened[key] ? undefined : { title: 'Opening the request', pace: 450, steps: ['Loading the answers', 'Loading what staff did'], onDone: () => mark('opened', lead.phone) };

  return (
    <Box component="section" aria-label="Request">
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1 }}>
        <Typography sx={[sectionTitleSx, { mb: 0 }] as never}>Request</Typography>
        <AgentPill {...(screeningBadge(lead.phone) ?? SCREENING_BADGE[result])} />
        <Box sx={{ ml: 'auto' }}><TonePill tone="neutral" label="Simulated" /></Box>
      </Box>
      {work ? <AgentWorking {...work} /> : (
        <Box sx={{ display: 'grid', gap: 1.5 }}>
          {result === 'incomplete' ? <Box sx={warningAlertSx}><MaterialSymbol name="warning" size={18} /><span>They left the page before sending the request. The agent saved the lead anyway, with the answers so far. It is called like every other lead.</span></Box> : null}
          <Box sx={{ display: 'grid', gap: 0.75 }} role="group" aria-label="Reach-outs">
            <Typography sx={quietSx}>
              {due === 'late' ? `No reach-out yet. The call was due by ${dayTime(callBy(screening.received))}: every lead is called within ${CALL_WITHIN_HOURS} hours.`
                : due === 'due' ? `Call by ${dayTime(callBy(screening.received))}: every lead is called within ${CALL_WITHIN_HOURS} hours, in one queue.`
                  : `${reachOuts.length} of ${REACH_OUTS.length} reach-outs made.`}
            </Typography>
            {reachOuts.map(({ at, by, result: outcome }, index) => (
              <Box key={at} sx={checkedSx}><MaterialSymbol name="check_circle" size={16} />{REACH_OUTS[index]} reach-out: {dayTime(at)}, {by}. {outcome}</Box>
            ))}
            {open && reachOuts.length < REACH_OUTS.length ? (
              <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1 }}>
                <Box component="select" aria-label="Result of the reach-out" value={reachResult} onChange={(event: ChangeEvent<HTMLSelectElement>) => setReachResult(event.target.value)} sx={{ height: 36, px: 1, borderRadius: '8px', font: 'inherit', fontSize: 14 }}>
                  {REACH_RESULTS.map((option) => <option key={option}>{option}</option>)}
                </Box>
                <CustomButton variant="outline" sx={buttonMd} onClick={() => { reachOut(lead.phone, 'You', reachResult); onSuccess(`${REACH_OUTS[reachOuts.length]} reach-out saved on the lead.`); }}>Record {REACH_OUTS[reachOuts.length]} reach-out</CustomButton>
              </Box>
            ) : null}
            {open && reachOuts.length >= REACH_OUTS.length ? <Typography sx={quietSx}>Three reach-outs made. Convert the lead if a visit was agreed, or reject it with a reason.</Typography> : null}
          </Box>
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
          {referral ? <Box sx={checkedSx}><MaterialSymbol name="check_circle" size={16} />You checked the referral at {time(referral)}</Box> : null}
          <Typography sx={quietSx}>Sample questions. The practice sets the final ones. No answer makes a lead urgent: the answers are for the person who calls.</Typography>
        </Box>
      )}
    </Box>
  );
}
