import { useEffect, useRef, useState } from 'react';
import { Box, IconButton, Typography } from '@mui/material';
import { MaterialSymbol, PillTabs } from '../../../components/common';
import { palette } from '../../../theme/palette';
import { useCan } from '../../auth/hooks/use-permissions';
import AgentWorking from '../../referrals/components/agent-working';
import { AgentPill, TonePill } from '../../referrals/components/referral-badges';
import { agentHeadSx, agentScrollSx, boxSx, effectsSx, headingSx, quietSx, textSx, titleSx } from '../../referrals/components/referral-fax-agent-styles';
import { noteSx } from '../../schedule/components/coverage-run-styles';
import { SUMMARY_LENGTHS, type ChartSummary, type KioskBlock, type SummaryParagraph } from '../data/chart-summary-data';
import { sourceNotes, type ChartSummaryRun } from '../hooks/use-chart-summary';

const linkSx = { p: 0, border: 0, background: 'none', font: 'inherit', fontSize: 13, fontWeight: 600, color: palette.primary.main, textDecoration: 'underline', cursor: 'pointer', textAlign: 'left' } as const;

/** One point of the summary. Each source is a link that opens the note it came from. */
function Point({ paragraph, summary }: { paragraph: SummaryParagraph; summary: ChartSummary }) {
  const [open, setOpen] = useState<string>();
  const { heading, text, from, check } = paragraph;
  const notes = sourceNotes(summary, from);
  const note = notes.find(({ id }) => id === open);
  return (
    <Box component="section" aria-label={heading} sx={boxSx}>
      <Typography component="h4" sx={headingSx}>{heading}</Typography>
      <Typography sx={[textSx, { lineHeight: 1.6 }] as never}>{text}</Typography>
      {check ? <Box sx={noteSx()} role="status"><MaterialSymbol name="warning" size={18} /><div><strong>Please check</strong>{check}</div></Box> : null}
      <Box sx={[quietSx, { display: 'flex', flexWrap: 'wrap', gap: '2px 10px' }] as never}>
        From:
        {notes.map(({ id, title, date }) => <Box component="button" type="button" key={id} aria-expanded={open === id} onClick={() => setOpen(open === id ? undefined : id)} sx={linkSx}>{title}, {date}</Box>)}
      </Box>
      {note ? (
        <Box sx={{ pl: 1.25, borderLeft: `2px solid ${palette.primary.main}`, fontSize: 13, color: palette.neutral['80'] }}>
          <strong>{note.title}</strong>, {note.kind.toLowerCase()}, {note.date}, {note.by}
          <Box>{note.excerpt}</Box>
          <Box sx={quietSx}>Sample note. The full note opens in the chart.</Box>
        </Box>
      ) : null}
    </Box>
  );
}

/**
 * Beside the visit note: the patient's earlier signed notes and reports, summarized for reading before the visit, at
 * the length the practice set. Read only: nothing here goes into the note. A design on one sample set
 * (`data/chart-summary-data.ts`): no model reads anything.
 * `kiosk`: what the patient entered on the in-room kiosk today, once it is in the chart.
 */
export default function ChartSummaryPanel({ summary, patient, run, kiosk, onClose }: { summary: ChartSummary; patient: string; run: ChartSummaryRun; kiosk?: KioskBlock; onClose: () => void }) {
  const panel = useRef<HTMLElement>(null);
  const paragraphs = summary.summaries[run.length];
  const none = !summary.visits.length;
  // One length for the practice: only who may edit the practice's settings can change it.
  const isAdmin = useCan('settings.edit_practice_profile');
  const kioskBox = kiosk ? (
    <Box component="section" aria-label="From the in-room kiosk today" sx={effectsSx}>
      <Typography component="h4" sx={headingSx}>From the in-room kiosk today</Typography>
      <Typography sx={quietSx}>History changes</Typography>
      <ul>{kiosk.history.map((line) => <li key={line}>{line}</li>)}</ul>
      <Typography sx={[quietSx, { mt: 1 }] as never}>Symptoms</Typography>
      <ul>{kiosk.symptoms.map((line) => <li key={line}>{line}</li>)}</ul>
      <Typography sx={[quietSx, { mt: 1 }] as never}>Entered by the patient in the exam room. Not checked against the notes above.</Typography>
    </Box>
  ) : null;

  // On a phone the panel sits under the note.
  useEffect(() => { panel.current?.scrollIntoView({ block: 'nearest' }); }, []);

  return (
    <Box component="section" ref={panel} aria-label="Chart summary" sx={{ minHeight: { xs: 480, md: 0 }, display: 'flex', flexDirection: 'column', overflow: 'hidden', backgroundColor: palette.solid.white, borderLeft: { md: `1px solid ${palette.neutral['10']}` }, borderTop: { xs: `1px solid ${palette.neutral['10']}`, md: 0 } }}>
      <Box sx={agentHeadSx}>
        <Typography component="h2" sx={headingSx}>Chart summary</Typography>
        <AgentPill {...(none ? { label: 'No prior notes', tone: 'neutral' as const } : run.opened ? { label: 'Summary ready', tone: 'info' as const } : { label: 'Working', tone: 'info' as const })} />
        <Box sx={{ ml: 'auto', flex: 'none', display: 'flex', alignItems: 'center', gap: 0.5 }}>
          <TonePill tone="neutral" label="Simulated" />
          <IconButton aria-label="Close Chart summary" size="small" onClick={onClose}><MaterialSymbol name="close" size={20} /></IconButton>
        </Box>
      </Box>

      {none ? (
        <Box sx={agentScrollSx}>
          <div>
            <Typography component="h3" sx={titleSx}>No summary</Typography>
            <Typography sx={textSx}>This patient has no prior notes here.</Typography>
          </div>
          {kioskBox}
        </Box>
      ) : !run.opened ? (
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
            <Typography sx={textSx}>Summary length: {SUMMARY_LENGTHS.find(({ value }) => value === run.length)?.text}. <Box component="span" sx={quietSx}>Set by the practice.</Box></Typography>
            {isAdmin ? (
              <Box sx={{ mt: 1 }}>
                <Typography sx={[quietSx, { mb: 0.5 }] as never}>Practice setting, for every clinician and patient:</Typography>
                <PillTabs value={run.length} options={SUMMARY_LENGTHS} onChange={run.setLength} ariaLabel="Summary length for the practice" variant="segmented" />
              </Box>
            ) : null}
          </Box>

          {kioskBox}

          {paragraphs.map((paragraph) => <Point key={paragraph.id} paragraph={paragraph} summary={summary} />)}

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
