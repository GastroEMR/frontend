import { useState } from 'react';
import { Box, Typography } from '@mui/material';
import { CustomButton, CustomSelect, MaterialSymbol } from '../../../components/common';
import { AgentPill, TonePill } from '../../referrals/components/referral-badges';
import { buttonMd } from '../../referrals/components/referral-control-styles';
import {
  agentBodySx, agentHeadSx, agentPanelSx, agentScrollSx, boxSx, checkedSx, headingSx, historySx, quietSx, textSx, titleSx,
} from '../../referrals/components/referral-fax-agent-styles';
import { factsSx, visitBodySx, visitCardSx, visitHeadSx } from '../../schedule/components/coverage-run-styles';
import { OUTREACH_BADGE } from '../constants/recall-outreach';
import { CLOSE_REASONS, eventTime, shownDay, type CloseReason, type OutreachPatient } from '../data/recall-outreach-data';
import { progressOf, type CallResult, type RecallOutreachRun } from '../hooks/use-recall-outreach';
import { quoteSx, typeSelectSx } from './recall-outreach-styles';

/** One patient of the batch: the recall or the missed visit on the left; what happened, and what staff do next, on the right. */
export default function RecallOutreachPatient({ patient, run, onBack }: { patient: OutreachPatient; run: RecallOutreachRun; onBack: () => void }) {
  const { state, set } = run;
  const now = progressOf(patient, state);
  const [reason, setReason] = useState<CloseReason>(CLOSE_REASONS[0]);
  const log = (result: CallResult) => set({ calls: { ...state.calls, [patient.id]: { result, day: state.day } } });
  // Both texts count toward the limit.
  const texts = now.events.filter(({ step }) => step === 'First text' || step === 'Second text').length;
  const contactBy = patient.missed?.procedure ? 'Phone. A missed procedure is never a message' : patient.missed?.again ? 'Phone. A second missed visit in a row is never a message' : patient.undelivered ? 'Phone. The text was not delivered' : 'Text';
  const facts: [string, string][] = [
    ...patient.recalls.flatMap(({ ref, type, overdue }): [string, string][] => [[`Recall ${ref}`, type], ['Was due', shownDay(-overdue)]]),
    ...(patient.missed ? [['Missed visit', patient.missed.visit], ['Missed on', shownDay(-patient.missed.daysAgo)], ['New time booked', 'No']] as [string, string][] : []),
    ['Provider', patient.recalls[0]?.provider ?? patient.missed?.provider ?? ''],
    ['Contact by', contactBy],
    ...(patient.recalls.length ? [['Fax to PCP', patient.pcp ? `${patient.pcp.name}, fax ${patient.pcp.fax}` : 'No PCP on file']] as [string, string][] : []),
    ['Recall notices', now.status === 'out' ? 'Off, asked to stop' : 'Allowed'],
    ['Messages in 30 days', `${texts} of 3 allowed`],
    ['Batch approved by', 'You'],
  ];
  return (
    <Box sx={{ ...visitCardSx, height: '100%' } as never}>
      <Box sx={visitHeadSx}>
        <CustomButton variant="outline" sx={buttonMd} onClick={onBack}>Back to batch</CustomButton>
        <Typography component="h2" sx={titleSx}>{patient.name}</Typography>
        <Box component="span" sx={quietSx}>MRN {patient.mrn}</Box>
        <Box sx={{ ml: 'auto', flex: 'none' }}><TonePill tone="neutral" label="Simulated" /></Box>
      </Box>
      <Box sx={[agentBodySx, visitBodySx] as never}>
        <Box component="section" aria-label={patient.recalls.length ? 'Recall' : 'Missed visit'} sx={agentPanelSx}>
          <Box sx={agentScrollSx}>
            <Typography component="h3" sx={headingSx}>{patient.recalls.length ? 'Recall' : 'Missed visit'}</Typography>
            <Box component="dl" sx={factsSx}>
              {facts.map(([label, value], i) => <div key={`${label} ${i}`}><dt>{label}</dt><dd>{value}</dd></div>)}
            </Box>
          </Box>
        </Box>
        <Box component="section" aria-label="Recall outreach agent" sx={agentPanelSx}>
          <Box sx={agentHeadSx}>
            <Typography component="h3" sx={headingSx}>Recall outreach agent</Typography>
            <AgentPill {...OUTREACH_BADGE[now.status]} />
          </Box>
          <Box sx={agentScrollSx}>
            <div>
              <Typography component="h4" sx={titleSx}>{now.title}</Typography>
              <Typography sx={textSx}>{now.text}</Typography>
            </div>
            {now.status === 'person' ? (
              <>
                <Box component="blockquote" sx={quoteSx}>{patient.quote}</Box>
                {state.taken
                  ? <Box sx={checkedSx}><MaterialSymbol name="check_circle" size={16} />You have the nurse task</Box>
                  : <div><CustomButton sx={buttonMd} onClick={() => set({ taken: true })}>Take the nurse task</CustomButton></div>}
              </>
            ) : null}
            {now.status === 'call' || (now.status === 'person' && state.taken) ? (
              <Box sx={boxSx}>
                <Typography component="h4" sx={headingSx}>After the call</Typography>
                <div><CustomButton sx={buttonMd} onClick={() => log('Booked')}>Booked</CustomButton></div>
                <Typography sx={quietSx}>No visit booked? Close the recall with a reason.</Typography>
                <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '10px' }}>
                  <Box sx={typeSelectSx}>
                    <CustomSelect
                      name="close-reason"
                      ariaLabel="Reason"
                      placeholder="Reason"
                      height={38}
                      fontSize="14px"
                      enableDeselect={false}
                      searchable={false}
                      value={reason}
                      items={CLOSE_REASONS.map((value) => ({ value, label: value }))}
                      onChange={({ target }) => setReason(target.value as CloseReason)}
                    />
                  </Box>
                  <CustomButton variant="outline" sx={buttonMd} onClick={() => log(reason)}>Closed with a reason</CustomButton>
                </Box>
              </Box>
            ) : null}
            <Box sx={boxSx}>
              <Typography component="h4" sx={headingSx}>History</Typography>
              <Box sx={{ ...historySx, gridTemplateColumns: '150px minmax(0, 1fr)' } as never}>
                {now.events.flatMap((event) => [<span key={`${event.text} time`}>{eventTime(event, state.approvedAt)}</span>, <span key={event.text}>{event.text}</span>])}
                {now.note ? <><span>Just now</span><span>{now.note}</span></> : null}
              </Box>
            </Box>
          </Box>
        </Box>
      </Box>
    </Box>
  );
}
