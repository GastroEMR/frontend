import { useEffect, useRef } from 'react';
import { Box, IconButton, Typography } from '@mui/material';
import { MaterialSymbol, PillTabs } from '../../../components/common';
import { palette } from '../../../theme/palette';
import AgentWorking from '../../referrals/components/agent-working';
import { AgentPill, TonePill } from '../../referrals/components/referral-badges';
import { agentHeadSx, agentScrollSx, boxSx, effectsSx, headingSx, quietSx, textSx, titleSx } from '../../referrals/components/referral-fax-agent-styles';
import { SUMMARY_LENGTHS, type ChartSummary } from '../data/chart-summary-data';
import { sourcesOf, type ChartSummaryRun } from '../hooks/use-chart-summary';

/**
 * Beside the visit note: the patient's earlier signed notes and reports, summarized for reading before the visit, at
 * the length the clinician picks. Read only: nothing here goes into the note. A design on one sample set
 * (`data/chart-summary-data.ts`): no model reads anything.
 */
export default function ChartSummaryPanel({ summary, patient, run, onClose }: { summary: ChartSummary; patient: string; run: ChartSummaryRun; onClose: () => void }) {
  const panel = useRef<HTMLElement>(null);
  const paragraphs = summary.summaries[run.length];

  // On a phone the panel sits under the note.
  useEffect(() => { panel.current?.scrollIntoView({ block: 'nearest' }); }, []);

  return (
    <Box component="section" ref={panel} aria-label="Chart summary" sx={{ minHeight: { xs: 480, md: 0 }, display: 'flex', flexDirection: 'column', overflow: 'hidden', backgroundColor: palette.solid.white, borderLeft: { md: `1px solid ${palette.neutral['10']}` }, borderTop: { xs: `1px solid ${palette.neutral['10']}`, md: 0 } }}>
      <Box sx={agentHeadSx}>
        <Typography component="h2" sx={headingSx}>Chart summary</Typography>
        <AgentPill {...(run.opened ? { label: 'Summary ready', tone: 'info' as const } : { label: 'Working', tone: 'info' as const })} />
        <Box sx={{ ml: 'auto', flex: 'none', display: 'flex', alignItems: 'center', gap: 0.5 }}>
          <TonePill tone="neutral" label="Simulated" />
          <IconButton aria-label="Close Chart summary" size="small" onClick={onClose}><MaterialSymbol name="close" size={20} /></IconButton>
        </Box>
      </Box>

      {!run.opened ? (
        <Box sx={agentScrollSx}>
          <AgentWorking title="Opening the summary" pace={600} steps={[`Loads the summary prepared ${summary.prepared}`, 'Checks that no note was signed since then']} onDone={run.open} />
        </Box>
      ) : (
        <Box sx={agentScrollSx}>
          <div>
            <Typography component="h3" sx={titleSx}>{patient}: {summary.visits.length} signed notes and reports</Typography>
            <Typography sx={textSx}>Prepared {summary.prepared}, the evening before this visit. If a note is signed after that, the summary is prepared again and says so here. It repeats what the signed notes say, with their dates. It gives no diagnosis and no advice.</Typography>
          </div>

          <Box>
            <PillTabs value={run.length} options={SUMMARY_LENGTHS} onChange={run.setLength} ariaLabel="Summary length" variant="segmented" />
            <Typography sx={[quietSx, { mt: 0.75 }] as never}>Your choice is kept for every patient.</Typography>
          </Box>

          {paragraphs.map(({ id, heading, text, from }) => (
            <Box component="section" key={id} aria-label={heading} sx={boxSx}>
              <Typography component="h4" sx={headingSx}>{heading}</Typography>
              <Typography sx={[textSx, { lineHeight: 1.6 }] as never}>{text}</Typography>
              <Typography sx={quietSx}>From: {sourcesOf(summary, from).join(' · ')}</Typography>
            </Box>
          ))}

          <Box sx={effectsSx}>
            <Typography component="h4" sx={headingSx}>What it was written from</Typography>
            <ul>
              {summary.visits.map(({ id, date, kind, title, by }) => <li key={id}>{date} · {kind} · {title} · {by}</li>)}
            </ul>
            <Typography sx={[quietSx, { mt: 1 }] as never}>
              Signed notes and reports of the last 3 years, at most 12, newest first.{summary.olderNotes ? ` ${summary.olderNotes} older ${summary.olderNotes === 1 ? 'note was' : 'notes were'} not read: open them in the chart.` : ''} What came in by fax since the last visit is under Since last visit.
            </Typography>
          </Box>
        </Box>
      )}
    </Box>
  );
}
