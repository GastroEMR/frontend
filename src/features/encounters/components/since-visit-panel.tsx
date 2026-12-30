import { useEffect, useRef, useState } from 'react';
import { Box, IconButton, Typography, type SxProps, type Theme } from '@mui/material';
import { CustomButton, CustomLabel, CustomSelect, MaterialSymbol } from '../../../components/common';
import { palette } from '../../../theme/palette';
import AgentWorking from '../../referrals/components/agent-working';
import { AgentPill, TonePill } from '../../referrals/components/referral-badges';
import { buttonMd } from '../../referrals/components/referral-control-styles';
import { agentFootSx, agentHeadSx, agentScrollSx, boxSx, checkedSx, effectsSx, headingSx, quietSx, textSx, titleSx } from '../../referrals/components/referral-fax-agent-styles';
import { noteSx } from '../../schedule/components/coverage-run-styles';
import type { NoteInsert } from '../constants/visit-note-templates';
import { SUMMARY_SECTIONS, type SinceVisit, type SummarySentence } from '../data/since-visit-data';
import { abnormalFirst, readItems, sinceText, summaryLines, summaryLock, unreadItems, type SinceRun } from '../hooks/use-since-visit';

/** A summary sentence is a button: it opens the lines of the document it came from. */
const sentenceSx: SxProps<Theme> = {
  display: 'block', width: '100%', p: '4px 6px', border: 0, borderRadius: '4px', background: 'none', font: 'inherit', fontSize: 14, lineHeight: 1.5, textAlign: 'left', cursor: 'pointer', color: palette.neutral['80'],
  '&:hover, &[aria-expanded=true]': { backgroundColor: palette.primary['00'] },
  '&:focus-visible': { outline: `2px solid ${palette.primary.main}` },
  '&[data-out]': { textDecoration: 'line-through', color: palette.neutral['60'] },
};
const sourceSx: SxProps<Theme> = { m: '4px 0 4px 6px', pl: 1.25, borderLeft: `2px solid ${palette.primary.main}`, fontSize: 13, color: palette.neutral['80'], '& ul': { m: 0, pl: 2.25 } };
const linkSx: SxProps<Theme> = { p: 0, border: 0, background: 'none', font: 'inherit', fontSize: 12, fontWeight: 600, color: palette.primary.main, textDecoration: 'underline', cursor: 'pointer', textAlign: 'left' };
const itemsSx: SxProps<Theme> = { m: 0, p: 0, listStyle: 'none', display: 'grid', gap: '8px', fontSize: 14, color: palette.neutral['80'], '& li': { display: 'grid', gap: '2px' }, '& li > span': { fontSize: 12, color: palette.neutral['60'] } };

/** One sentence, the document lines behind it, and the decision it may need. */
function Sentence({ sentence, since, run, locked }: { sentence: SummarySentence; since: SinceVisit; run: SinceRun; locked: boolean }) {
  const [open, setOpen] = useState(false);
  const { id, text, from, check, abnormal } = sentence;
  const answer = run.answers[id];
  const item = since.items.find((row) => row.id === from.item);
  return (
    <div>
      {abnormal ? <Box sx={{ pl: '6px' }}><TonePill tone="critical" label="Abnormal" /></Box> : null}
      <Box component="button" type="button" aria-expanded={open} data-out={answer === 'out' || undefined} onClick={() => setOpen(!open)} sx={sentenceSx}>{text}</Box>
      {item ? <Box component="button" type="button" aria-expanded={open} onClick={() => setOpen(!open)} sx={[linkSx, { ml: '6px', mr: 1.5 }] as never}>Document: {item.title}</Box> : null}
      {open && item ? (
        <Box sx={sourceSx}>
          <strong>{item.title}</strong>, {item.from}, dated {item.dated}
          <ul>{from.lines.map((line) => <li key={line}>{item.lines[line]}</li>)}</ul>
        </Box>
      ) : null}
      {check && !answer ? (
        <Box sx={[noteSx(), { mt: 0.5 }] as never} role="status">
          <MaterialSymbol name="warning" size={18} />
          <div><strong>Please check</strong>{check}</div>
          <Box sx={{ display: 'flex', gap: 1 }}>
            <CustomButton variant="outline" sx={buttonMd} onClick={() => run.answer(id, 'keep')}>Keep it</CustomButton>
            <CustomButton variant="outline" sx={buttonMd} onClick={() => run.answer(id, 'out')}>Leave it out</CustomButton>
          </Box>
        </Box>
      ) : null}
      {!check && !locked ? (
        <Box component="button" type="button" onClick={() => run.answer(id, answer === 'out' ? undefined : 'out')} sx={{ ml: '6px', p: 0, border: 0, background: 'none', font: 'inherit', fontSize: 12, fontWeight: 600, color: palette.primary.main, cursor: 'pointer' }}>
          {answer === 'out' ? 'Put it back' : 'Leave it out'}
        </Box>
      ) : null}
      {check && answer ? (
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, pl: '6px' }}>
          <Box component="span" sx={quietSx}>{answer === 'keep' ? 'You kept this' : 'You left this out'}</Box>
          {locked ? null : <Box component="button" type="button" onClick={() => run.answer(id)} sx={{ p: 0, border: 0, background: 'none', font: 'inherit', fontSize: 12, fontWeight: 600, color: palette.primary.main, cursor: 'pointer' }}>Change</Box>}
        </Box>
      ) : null}
    </div>
  );
}

/** A document the agent could not read: a person reads it. The link opens the document. */
function NeedsPerson({ item }: { item: SinceVisit['items'][number] }) {
  const [open, setOpen] = useState(false);
  return (
    <span>
      {item.title}, {item.from}: {item.unread}{' '}
      <Box component="button" type="button" aria-expanded={open} onClick={() => setOpen(!open)} sx={linkSx}>Open the document</Box>
      {open ? <Box component="span" sx={{ display: 'block' }}>{item.kind}, {item.how.toLowerCase()}, {item.pages} page{item.pages === 1 ? '' : 's'}. Sample: the page itself opens from the chart&apos;s Documents.</Box> : null}
    </span>
  );
}

/**
 * Beside the visit note: everything that arrived for this patient since the last signed visit, summarized, with each
 * sentence tied to its document. The clinician reads it, leaves out what is wrong and inserts the rest into the note,
 * so nothing has to be dictated again. A design on one sample set (`data/since-visit-data.ts`): no model reads anything.
 */
export default function SinceVisitPanel({ since, patient, run, onCopy, onClose, onSuccess, onError }: {
  since: SinceVisit;
  patient: string;
  run: SinceRun;
  /** Writes into the note on screen; false when its template has no such section. */
  onCopy: (field: string, insert: NoteInsert) => boolean;
  onClose: () => void;
  onSuccess: (message: string) => void;
  onError: (message: string) => void;
}) {
  const panel = useRef<HTMLElement>(null);
  const [section, setSection] = useState(SUMMARY_SECTIONS[0].value);
  const read = readItems(since);
  const unread = unreadItems(since);
  const lock = summaryLock(since, run.answers);
  const inserted = SUMMARY_SECTIONS.find(({ value }) => value === run.insertedInto)?.label;
  const none = !since.items.length;
  const abnormal = since.sentences.filter((sentence) => sentence.abnormal).length;

  // On a phone the panel sits under the note.
  useEffect(() => { panel.current?.scrollIntoView({ block: 'nearest' }); }, []);

  return (
    <Box component="section" ref={panel} aria-label="Since the last visit" sx={{ minHeight: { xs: 480, md: 0 }, display: 'flex', flexDirection: 'column', overflow: 'hidden', backgroundColor: palette.solid.white, borderLeft: { md: `1px solid ${palette.neutral['10']}` }, borderTop: { xs: `1px solid ${palette.neutral['10']}`, md: 0 } }}>
      <Box sx={agentHeadSx}>
        <Typography component="h2" sx={headingSx}>Since the last visit</Typography>
        <AgentPill {...(none ? { label: 'Nothing new', tone: 'neutral' as const } : !run.opened ? { label: 'Working', tone: 'info' as const } : inserted ? { label: 'In the note', tone: 'success' as const } : { label: 'Summary ready', tone: 'info' as const })} />
        <Box sx={{ ml: 'auto', flex: 'none', display: 'flex', alignItems: 'center', gap: 0.5 }}>
          <TonePill tone="neutral" label="Simulated" />
          <IconButton aria-label="Close Since the last visit" size="small" onClick={onClose}><MaterialSymbol name="close" size={20} /></IconButton>
        </Box>
      </Box>

      {none ? (
        <Box sx={agentScrollSx}>
          <div>
            <Typography component="h3" sx={titleSx}>No new results since the last visit</Typography>
            <Typography sx={textSx}>Nothing was filed to {patient}&apos;s chart {sinceText(since)}.</Typography>
          </div>
        </Box>
      ) : !run.opened ? (
        <Box sx={agentScrollSx}>
          <AgentWorking title="Reading what came in" pace={800} steps={[since.lastVisit ? `Finds the last signed visit: ${since.lastVisit}` : 'Finds no signed visit: this is the first one', `Collects the ${since.items.length} documents filed to the chart ${since.lastVisit ? 'since then' : 'so far'}`, 'Summarizes only what each document says', 'Marks what it could not read']} onDone={run.open} />
        </Box>
      ) : (
        <>
          <Box sx={agentScrollSx}>
            <div>
              <Typography component="h3" sx={titleSx}>{inserted ? 'The summary is in the note' : `${since.items.length} documents came in for ${patient}`}</Typography>
              <Typography sx={textSx}>{inserted ? `Under ${inserted}. Edit it there like anything you typed. Only you can sign the note.` : `Received ${sinceText(since)}. Nothing is in the note yet. Click a sentence to see the lines it came from.`}</Typography>
            </div>

            <Box component="section" aria-label="Summary" sx={boxSx}>
              <Typography component="h4" sx={headingSx}>Summary of {read.length} documents</Typography>
              {abnormal ? <Box sx={noteSx()} role="status"><MaterialSymbol name="warning" size={18} /><div><strong>{abnormal === 1 ? '1 result is flagged abnormal' : `${abnormal} results are flagged abnormal`}</strong>Shown first. The provider was alerted.</div></Box> : null}
              {abnormalFirst(since.sentences).map((sentence) => <Sentence key={sentence.id} sentence={sentence} since={since} run={run} locked={Boolean(inserted)} />)}
              <Typography sx={quietSx}>The summary repeats what the documents say, with their dates and flags. It gives no diagnosis and no advice.</Typography>
            </Box>

            {unread.length ? (
              <Box sx={noteSx()} role="status">
                <MaterialSymbol name="warning" size={18} />
                <div>
                  <strong>Needs a person: {unread.length === 1 ? '1 document was not summarized' : `${unread.length} documents were not summarized`}</strong>
                  {unread.map((item) => <NeedsPerson key={item.id} item={item} />)}
                </div>
              </Box>
            ) : null}

            <Box sx={effectsSx}>
              <Typography component="h4" sx={headingSx}>What came in</Typography>
              <Box component="ul" sx={itemsSx}>
                {since.items.map(({ id, kind, title, from, how, dated, pages, unread: why }) => (
                  <li key={id}>
                    {title}
                    <span>{kind} · {from} · {how} · dated {dated} · {pages} page{pages === 1 ? '' : 's'} · {why ? 'Needs a person' : 'Summarized'}</span>
                  </li>
                ))}
              </Box>
              <Typography sx={quietSx}>Only documents filed to this chart are here, at most 20, newest first. A fax still waiting in the fax queue is not.</Typography>
            </Box>
          </Box>

          <Box sx={[agentFootSx, { alignItems: 'flex-end' }] as never}>
            {inserted ? <Box sx={checkedSx}><MaterialSymbol name="check_circle" size={16} />Inserted into {inserted}</Box> : (
              <>
                <Box sx={{ flex: '0 1 230px' }}>
                  <CustomLabel label="Note Section" />
                  <CustomSelect name="summary-section" placeholder="Select" ariaLabel="Note Section" value={section} items={SUMMARY_SECTIONS} enableDeselect={false} searchable={false} fontSize="14px" onChange={(event) => setSection(String(event.target.value))} />
                </Box>
                <CustomButton
                  sx={buttonMd}
                  disabled={Boolean(lock)}
                  onClick={() => {
                    const label = SUMMARY_SECTIONS.find(({ value }) => value === section)?.label;
                    if (!onCopy(section, { lines: summaryLines(since, run.answers) })) { onError(`This note template has no ${label} section.`); return; }
                    run.markInserted(section);
                    onSuccess(`Summary inserted into ${label}.`);
                  }}
                >
                  Insert into note
                </CustomButton>
                {lock ? <Box component="span" sx={[quietSx, { flex: '1 1 100%' }] as never}>{lock}</Box> : null}
              </>
            )}
          </Box>
        </>
      )}
    </Box>
  );
}
