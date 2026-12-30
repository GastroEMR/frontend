import { useEffect, useRef, useState } from 'react';
import { Box, IconButton, Typography, type SxProps, type Theme } from '@mui/material';
import { CustomButton, CustomLabel, CustomSelect, MaterialSymbol, PillTabs } from '../../../components/common';
import dayjs from '../../../lib/dayjs';
import { DATE_FORMAT, formatDateTime, TIME_FORMAT } from '../../../lib/formatters';
import { palette } from '../../../theme/palette';
import AgentWorking from '../../referrals/components/agent-working';
import { AgentPill, TonePill } from '../../referrals/components/referral-badges';
import { buttonMd } from '../../referrals/components/referral-control-styles';
import {
  agentFootSx, agentHeadSx, agentScrollSx, boxSx, checkedSx, effectsSx, headingSx, quietSx, textSx, titleSx,
} from '../../referrals/components/referral-fax-agent-styles';
import { noteSx } from '../../schedule/components/coverage-run-styles';
import type { NoteInsert } from '../constants/visit-note-templates';
import { KEEP_DAYS, type KeepDays, type ScribeLine, type ScribeSentence, type ScribeVisit } from '../data/scribe-data';
import { deleteOn, draftOf, heardOnly, linesToCopy, type ScribeRun } from '../hooks/use-scribe';
import { useCan } from '../../auth/hooks/use-permissions';
import { filedFor } from '../../referrals/hooks/use-fax-agent';
import AgentModeNote from '../../settings/components/agent-mode-note';

const WHO: Record<ScribeLine['who'], string> = { clinician: 'You', patient: 'Patient', other: 'Other person', gap: 'Not clear' };
const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;

const linesSx: SxProps<Theme> = {
  m: 0, p: 0, listStyle: 'none', display: 'grid', gap: '10px', fontSize: 14, lineHeight: 1.5, color: palette.neutral['80'],
  '& li': { display: 'grid', gridTemplateColumns: '76px 1fr', gap: '8px' },
  '& li > span:first-of-type': { fontSize: 12, lineHeight: '21px', color: palette.neutral['60'] },
  '& li[data-gap]': { color: palette.warning['70'] },
};
/** A drafted sentence is a button: it opens the words it came from. */
const sentenceSx: SxProps<Theme> = {
  display: 'block', width: '100%', p: '4px 6px', border: 0, borderRadius: '4px', background: 'none', font: 'inherit', fontSize: 14, lineHeight: 1.5, textAlign: 'left', cursor: 'pointer', color: palette.neutral['80'],
  '&:hover, &[aria-expanded=true]': { backgroundColor: palette.primary['00'] },
  '&:focus-visible': { outline: `2px solid ${palette.primary.main}` },
  '&[data-out]': { textDecoration: 'line-through', color: palette.neutral['60'] },
};

function Lines({ lines }: { lines: ScribeLine[] }) {
  return (
    <Box component="ul" sx={linesSx}>
      {lines.map(({ who, at, text }) => <li key={at} data-gap={who === 'gap' || undefined}><span>{WHO[who]} {clock(at)}</span><span>{text}</span></li>)}
    </Box>
  );
}

/** One drafted sentence, what was said for it, and the question it may carry. */
function Sentence({ sentence, visit, run, locked }: { sentence: ScribeSentence; visit: ScribeVisit; run: ScribeRun; locked: boolean }) {
  const [open, setOpen] = useState(false);
  const { id, text, from, check } = sentence;
  const answer = run.answers[id];
  return (
    <div>
      <Box component="button" type="button" aria-expanded={open} data-out={answer === 'out' || undefined} onClick={() => setOpen(!open)} sx={sentenceSx}>{text}</Box>
      {open ? <Box sx={{ m: '4px 0 4px 6px', pl: 1.25, borderLeft: `2px solid ${palette.primary.main}` }}><Lines lines={from.map((line) => visit.lines[line])} /></Box> : null}
      {check && !answer ? (
        <Box sx={[noteSx(), { mt: 0.5 }] as never} role="status">
          <MaterialSymbol name="warning" size={18} />
          <div><strong>Please check</strong>{check}</div>
          <Box sx={{ display: 'flex', gap: 1 }}>
            <CustomButton variant="outline" sx={buttonMd} onClick={() => run.answer(id, 'right')}>It is right</CustomButton>
            <CustomButton variant="outline" sx={buttonMd} onClick={() => run.answer(id, 'out')}>Leave it out</CustomButton>
          </Box>
        </Box>
      ) : null}
      {check && answer ? (
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, pl: '6px' }}>
          <Box component="span" sx={quietSx}>{answer === 'right' ? 'You checked this' : 'You left this out'}</Box>
          {locked ? null : <Box component="button" type="button" onClick={() => run.answer(id)} sx={{ p: 0, border: 0, background: 'none', font: 'inherit', fontSize: 12, fontWeight: 600, color: palette.primary.main, cursor: 'pointer' }}>Change</Box>}
        </Box>
      ) : null}
    </div>
  );
}

/**
 * The AI scribe beside the visit note: consent, the conversation as it is heard, then a draft the clinician copies in
 * section by section. A design on one sample visit (`data/scribe-data.ts`): no microphone is used.
 */
export default function ScribePanel({ visit, run, onCopy, onClose, onSuccess, onError }: {
  visit: ScribeVisit;
  run: ScribeRun;
  /** Writes into the note on screen; false when its template has no such section. */
  onCopy: (field: string, insert: NoteInsert) => boolean;
  onClose: () => void;
  onSuccess: (message: string) => void;
  onError: (message: string) => void;
}) {
  // The agent drafting after Stop. The recording is stopped already.
  const [drafting, setDrafting] = useState(false);
  const [view, setView] = useState<'draft' | 'said'>('draft');
  const panel = useRef<HTMLElement>(null);
  const end = useRef<HTMLDivElement>(null);
  const { phase, heard, listening, lost, ended, copied, keepDays } = run;
  // One time for the practice: only who may edit the practice's settings can change it.
  const isAdmin = useCan('settings.edit_practice_profile');
  const said = visit.lines.slice(0, heard);
  const sections = draftOf(visit, heard);
  const toDo = heardOnly(visit.toDo, heard);
  // What the fax agent put in this chart, so the clinician reads the referral before the patient talks.
  const filed = filedFor(visit.mrn);
  const filedBox = (
    <Box sx={effectsSx}>
      <Typography component="h4" sx={headingSx}>Filed to this chart by the fax agent</Typography>
      {filed.length ? (
        <Box component="ul" sx={{ m: 0, pl: 2.25, display: 'grid', gap: 0.5, fontSize: 14, color: palette.neutral['80'] }}>
          {filed.map((row) => <li key={row.id}>{row.type} from {row.from}, received {formatDateTime(row.received)}. Approved by {row.by}.</li>)}
        </Box>
      ) : <Typography sx={textSx}>Nothing. No fax is filed to this chart.</Typography>}
      <Typography sx={quietSx}>Read them in the chart&apos;s Documents. The scribe does not read them into the draft.</Typography>
    </Box>
  );
  const consent = `Consent recorded by you at ${dayjs(run.consentAt).format(TIME_FORMAT)}.`;
  const copiedTitles = visit.sections.filter(({ field }) => copied.includes(field)).map(({ title }) => title);
  const allCopied = sections.length > 0 && sections.every(({ field }) => copied.includes(field));

  // On a phone the panel sits under the note.
  useEffect(() => { panel.current?.scrollIntoView({ block: 'nearest' }); }, []);
  useEffect(() => { if (listening) end.current?.scrollIntoView({ block: 'nearest' }); }, [listening, heard]);

  const pill: Parameters<typeof AgentPill>[0] = drafting ? { label: 'Working', tone: 'info' }
    : phase === 'consent' ? { label: 'Needs consent', tone: 'warning' }
      : phase === 'refused' ? { label: 'Not recording', tone: 'neutral' }
        : phase === 'recording' ? listening ? { label: 'Recording', tone: 'critical' } : lost ? { label: 'Audio lost', tone: 'critical' } : { label: ended ? 'Visit ended' : 'Paused', tone: 'neutral' }
          : allCopied ? { label: 'In the note', tone: 'success' } : { label: 'Draft ready', tone: 'info' };

  return (
    <Box component="section" ref={panel} aria-label="AI scribe" sx={{ minHeight: { xs: 480, md: 0 }, display: 'flex', flexDirection: 'column', overflow: 'hidden', backgroundColor: palette.solid.white, borderLeft: { md: `1px solid ${palette.neutral['10']}` }, borderTop: { xs: `1px solid ${palette.neutral['10']}`, md: 0 } }}>
      <Box sx={agentHeadSx}>
        <Typography component="h2" sx={headingSx}>AI scribe</Typography>
        <AgentPill {...pill} />
        <Box sx={{ ml: 'auto', flex: 'none', display: 'flex', alignItems: 'center', gap: 0.5 }}>
          <TonePill tone="neutral" label="Simulated" />
          <IconButton aria-label="Close AI scribe" size="small" onClick={onClose}><MaterialSymbol name="close" size={20} /></IconButton>
        </Box>
        <AgentModeNote agent="scribe" name="The AI scribe" alone="It drafts each section without waiting. Copying a section into the note and signing stay with the clinician." still="This demo screen still shows the approval step." />
      </Box>

      {phase === 'consent' || phase === 'refused' ? (
        <>
          <Box sx={agentScrollSx}>
            {phase === 'consent' ? (
              <>
                {filedBox}
                <div>
                  <Typography component="h3" sx={titleSx}>Ask the patient first</Typography>
                  <Typography sx={textSx}>Nothing is recorded until {visit.patient} agrees.</Typography>
                </div>
                <Box sx={effectsSx}>
                  <Typography component="h4" sx={headingSx}>You can say</Typography>
                  <Typography sx={textSx}>&ldquo;I would like to record our talk so a computer can draft my notes. I check everything it writes. You can say no, or ask me to stop at any time. Is that okay?&rdquo;</Typography>
                </Box>
                <Typography sx={textSx}>If someone came with the patient, or an interpreter is in the room, they have to agree too. What they say is marked as another person&apos;s, never written as the patient&apos;s own words.</Typography>
                <Typography sx={quietSx}>Sample wording. The clinic&apos;s lawyer sets the final text, since the rules differ by state.</Typography>
              </>
            ) : (
              <div>
                <Typography component="h3" sx={titleSx}>The patient said no</Typography>
                <Typography sx={textSx}>No recording or draft is kept. Write the note as usual.</Typography>
                {copiedTitles.length ? <Box sx={[noteSx(), { mt: 1.5 }] as never} role="status"><MaterialSymbol name="warning" size={18} /><div><strong>Remove what you copied from the note</strong>{copiedTitles.join(', ')}. The agent does not change the note itself.</div></Box> : null}
              </div>
            )}
          </Box>
          <Box sx={agentFootSx}>
            {phase === 'consent' ? (
              <>
                <CustomButton sx={buttonMd} icon={<MaterialSymbol name="mic" size={18} />} onClick={run.record}>Everyone agreed, start</CustomButton>
                <CustomButton variant="outline" sx={buttonMd} onClick={run.refuse}>Patient said no</CustomButton>
              </>
            ) : <CustomButton variant="outline" sx={buttonMd} onClick={run.askAgain}>Ask again</CustomButton>}
          </Box>
        </>
      ) : null}

      {phase === 'recording' ? (
        <>
          <Box sx={agentScrollSx}>
            <Typography sx={quietSx}>{consent} Sample conversation: no microphone is used.</Typography>
            <Box aria-live="polite"><Lines lines={said} /></Box>
            {lost ? (
              <Box sx={noteSx()} role="alert"><MaterialSymbol name="warning" size={18} /><div><strong>The microphone stopped</strong>Nothing is being recorded. What was heard so far is kept. The agent writes nothing for the part it did not hear, so add that to the note yourself.</div></Box>
            ) : <Typography role="status" sx={quietSx}>{listening ? 'Listening…' : ended ? 'The conversation has ended.' : 'Paused. Nothing is being recorded.'}</Typography>}
            {listening ? <Box component="button" type="button" onClick={run.lose} sx={{ alignSelf: 'flex-start', p: 0, border: 0, background: 'none', font: 'inherit', fontSize: 12, color: palette.text.secondary, textDecoration: 'underline', cursor: 'pointer' }}>For the demo: the microphone stops</Box> : null}
            <div ref={end} />
          </Box>
          <Box sx={agentFootSx}>
            <CustomButton sx={buttonMd} disabled={!heard} icon={<MaterialSymbol name="stop_circle" size={18} />} onClick={() => { run.stop(); setDrafting(true); setView('draft'); }}>Stop and draft</CustomButton>
            {ended ? null : <CustomButton variant="outline" sx={buttonMd} onClick={listening ? run.pause : run.record}>{listening ? 'Pause' : lost ? 'Start recording again' : 'Continue'}</CustomButton>}
            <CustomButton variant="outline" sx={buttonMd} onClick={run.refuse}>Patient said stop, delete it</CustomButton>
          </Box>
        </>
      ) : null}

      {phase === 'draft' && drafting ? (
        <Box sx={agentScrollSx}>
          <AgentWorking title="Drafting the note" pace={900} steps={['Sorts out who said what', 'Writes only what was said, section by section', 'Marks what was not clear']} onDone={() => setDrafting(false)} />
        </Box>
      ) : null}

      {phase === 'draft' && !drafting ? (
        <>
          <Box sx={agentScrollSx}>
            <div>
              <Typography component="h3" sx={titleSx}>{allCopied ? 'The draft is in the note' : 'Read it, then copy what you accept'}</Typography>
              <Typography sx={textSx}>{allCopied ? 'Edit it there like anything you typed. Only you can sign it.' : 'Nothing is in the note yet. Click a sentence to see what was said.'}</Typography>
            </div>
            {filedBox}
            <Box><PillTabs value={view} options={[{ value: 'draft', label: 'Draft' }, { value: 'said', label: 'Conversation' }]} onChange={setView} ariaLabel="Scribe views" /></Box>
            {view === 'said' ? <Lines lines={said} /> : (
              <>
                {sections.length ? null : <Typography sx={textSx}>Too little was said to draft anything.</Typography>}
                {sections.map((section) => {
                  const lines = linesToCopy(section, run.answers);
                  const isCopied = copied.includes(section.field);
                  return (
                    <Box key={section.field} component="section" aria-label={section.title} sx={boxSx}>
                      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1, minHeight: 32 }}>
                        <Typography component="h4" sx={headingSx}>{section.title}</Typography>
                        {isCopied ? <Box sx={checkedSx}><MaterialSymbol name="check_circle" size={16} />In the note</Box> : (
                          <CustomButton
                            variant="outline"
                            sx={buttonMd}
                            disabled={!lines?.length}
                            onClick={() => {
                              if (!lines || !onCopy(section.field, { lines })) { onError(`This note template has no ${section.title} section.`); return; }
                              run.markCopied(section.field);
                              onSuccess(`${section.title} copied to the note.`);
                            }}
                          >
                            Copy to note
                          </CustomButton>
                        )}
                      </Box>
                      {section.sentences.map((sentence) => <Sentence key={sentence.id} sentence={sentence} visit={visit} run={run} locked={isCopied} />)}
                    </Box>
                  );
                })}
                {toDo.length ? (
                  <Box sx={effectsSx}>
                    <Typography component="h4" sx={headingSx}>You said you would</Typography>
                    <ul>{toDo.map(({ id, text }) => <li key={id}>{text}</li>)}</ul>
                    <Typography sx={quietSx}>The agent does not order or book anything.</Typography>
                  </Box>
                ) : null}
                <Typography sx={quietSx}>
                  {consent}{' '}
                  {ended ? `Nothing was said for: ${visit.blank.join(', ')}.` : 'The recording stopped early. Sections with nothing said are not here.'}
                  {said.filter(({ who }) => who === 'gap').map(({ at, text }) => ` At ${clock(at)}: ${text} Nothing was drafted from it.`)}
                </Typography>
                <Typography sx={quietSx}>After you sign the note, the recording, the written-out conversation and this draft are deleted. Only the note stays. With no signature they are deleted after {keepDays} days{run.consentAt ? `, on ${deleteOn(run.consentAt, keepDays).format(DATE_FORMAT)}` : ''}, and at once when the patient withdraws consent. The {keepDays} days are set by the practice.</Typography>
                {isAdmin ? (
                  <Box sx={{ maxWidth: 230 }}>
                    <CustomLabel label="Practice setting: keep an unsigned recording and draft" />
                    <CustomSelect name="scribe-keep-days" placeholder="Select" ariaLabel="Keep an unsigned recording and draft" value={String(keepDays)} items={KEEP_DAYS.map((days) => ({ value: String(days), label: `${days} days` }))} enableDeselect={false} searchable={false} fontSize="14px" onChange={(event) => run.setKeepDays(Number(event.target.value) as KeepDays)} />
                  </Box>
                ) : null}
              </>
            )}
          </Box>
          <Box sx={agentFootSx}>
            {ended ? null : <CustomButton variant="outline" sx={buttonMd} onClick={run.record}>Keep recording</CustomButton>}
            <CustomButton variant="outline" sx={buttonMd} onClick={run.refuse}>Patient withdrew consent, delete it</CustomButton>
          </Box>
        </>
      ) : null}
    </Box>
  );
}
