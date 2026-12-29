import { Box, Typography } from '@mui/material';
import { CustomButton, MaterialSymbol } from '../../../components/common';
import { AgentPill, TonePill } from '../../referrals/components/referral-badges';
import { buttonMd } from '../../referrals/components/referral-control-styles';
import {
  agentBodySx, agentHeadSx, agentPanelSx, agentScrollSx, boxSx, checkedSx, headingSx, historySx, quietSx, textSx, titleSx,
} from '../../referrals/components/referral-fax-agent-styles';
import { factsSx, visitBodySx, visitCardSx, visitHeadSx } from '../../schedule/components/coverage-run-styles';
import { OUTREACH_BADGE } from '../constants/recall-outreach';
import { eventTime, shownDay, type OutreachPatient } from '../data/recall-outreach-data';
import { CALL_RESULTS, progressOf, type RecallOutreachRun } from '../hooks/use-recall-outreach';
import { quoteSx } from './recall-outreach-styles';

/** One patient of the batch: the recall or the missed visit on the left; what happened, and what staff do next, on the right. */
export default function RecallOutreachPatient({ patient, run, onBack }: { patient: OutreachPatient; run: RecallOutreachRun; onBack: () => void }) {
  const { state, set } = run;
  const now = progressOf(patient, state);
  // Every message counts toward the limit: the two emails and the text that goes with the second one.
  const emails = now.events.filter(({ step, text }) => step === 'First email' || step === 'Second email' || text.startsWith('Text sent')).length;
  const contactBy = patient.missed?.procedure ? 'Phone. A missed procedure is never a message' : patient.missed?.again ? 'Phone. A second missed visit in a row is never a message' : patient.noEmail ? 'Phone. No email on file' : patient.bounced ? 'Phone. Email bounced' : patient.texts ? 'Email and text. Agreed to texts' : 'Email. Has not agreed to texts';
  const facts: [string, string][] = [
    ...patient.recalls.flatMap(({ ref, type, overdue }): [string, string][] => [[`Recall ${ref}`, type], ['Was due', shownDay(-overdue)]]),
    ...(patient.missed ? [['Missed visit', patient.missed.visit], ['Missed on', shownDay(-patient.missed.daysAgo)], ['New time booked', 'No']] as [string, string][] : []),
    ['Provider', patient.recalls[0]?.provider ?? patient.missed?.provider ?? ''],
    ['Contact by', contactBy],
    ['Reminders', now.status === 'out' ? 'Off, asked to stop' : 'Allowed'],
    ['Messages in 30 days', `${emails} of 3 allowed`],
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
            {now.status === 'call' || now.status === 'noanswer' || (now.status === 'person' && state.taken) ? (
              <Box sx={boxSx}>
                <Typography component="h4" sx={headingSx}>Log the call</Typography>
                <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: '10px' }}>
                  {CALL_RESULTS.map((result) => (
                    <CustomButton key={result} variant="outline" sx={buttonMd} onClick={() => set({ calls: { ...state.calls, [patient.id]: { result, day: state.day } } })}>{result}</CustomButton>
                  ))}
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
