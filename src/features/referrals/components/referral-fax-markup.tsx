import { useState, type KeyboardEvent, type MouseEvent } from 'react';
import { Box, IconButton, Typography } from '@mui/material';
import { CustomButton, CustomInput, MaterialSymbol } from '../../../components/common';
import dayjs from '../../../lib/dayjs';
import { palette } from '../../../theme/palette';
import type { AgentPage } from '../data/fax-agent-data';
import { isArrow, NOTE_MAX, noteLock, nudge, noteNumber, saveLock, useFaxMarkup, type Point } from '../hooks/use-fax-markup';
import { buttonSm } from './referral-control-styles';
import { checkedSx, headingSx, paperLineSx, paperRuleSx, paperSx, paperWrapSx, quietSx, sectionHeadSx, textSx } from './referral-fax-agent-styles';
import { arrowLayerSx, keyMarkSx, markListSx, markToolsSx, pinSx, pointSx, sheetSx } from './referral-fax-markup-styles';

const INK = palette.negative['70'];

/**
 * The fax's page, with the line the agent is unsure of marked until someone checks it. Staff can write notes on it and
 * draw arrows, then save a marked-up copy. A design on the sample pages: nothing is stored, and the original is never changed.
 */
export default function FaxMarkup({ page, marked, pageKey, received, chart, onSuccess }: {
  page: AgentPage;
  marked?: string;
  /** Names the fax and the page: marks belong to one page. */
  pageKey: string;
  received: string;
  /** The chart this page is filed to, or nothing while it is not filed. */
  chart?: string;
  onSuccess: (message: string) => void;
}) {
  const markup = useFaxMarkup(pageKey);
  const [tool, setTool] = useState<'note' | 'arrow'>();
  // Where the next note goes, or where the arrow being drawn starts.
  const [point, setPoint] = useState<Point>();
  const [text, setText] = useState('');
  const [tried, setTried] = useState(false);
  const { marks, copies } = markup;
  const lock = saveLock(marks, markup.unsaved);
  const noteError = noteLock(text);

  // Without a mouse: the arrow keys move this mark over the page and Enter places it. Shown once a key was used.
  const [keyMark, setKeyMark] = useState<Point>();

  const pick = (next?: 'note' | 'arrow') => { setTool(next); setPoint(undefined); setText(''); setTried(false); setKeyMark(undefined); };
  const place = (at: Point) => {
    if (tool === 'note') setPoint(at);
    if (tool === 'arrow' && !point) setPoint(at);
    if (tool === 'arrow' && point && isArrow(point, at)) { markup.addArrow(point, at); setPoint(undefined); }
  };
  const click = (event: MouseEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    setKeyMark(undefined);
    place({ x: ((event.clientX - box.left) / box.width) * 100, y: ((event.clientY - box.top) / box.height) * 100 });
  };
  const key = (event: KeyboardEvent<HTMLDivElement>) => {
    const at = keyMark ?? point ?? { x: 50, y: 50 };
    if (event.key.startsWith('Arrow')) { event.preventDefault(); setKeyMark(nudge(at, event.key, event.shiftKey)); }
    if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); setKeyMark(at); place(at); }
  };

  return (
    <Box component="section" aria-label="Fax page" sx={paperWrapSx}>
      <Box sx={sectionHeadSx}>
        <Box component="span" sx={quietSx}>{page.label}</Box>
        <Box component="span" sx={quietSx}>{marks.length ? 'Original fax, with your marks' : 'Original fax'}</Box>
      </Box>
      <Box sx={markToolsSx}>
        <CustomButton variant={tool === 'note' ? 'primary' : 'outline'} size="sm" sx={buttonSm} icon={<MaterialSymbol name="comment" size={16} />} onClick={() => pick(tool === 'note' ? undefined : 'note')}>Add note</CustomButton>
        <CustomButton variant={tool === 'arrow' ? 'primary' : 'outline'} size="sm" sx={buttonSm} icon={<MaterialSymbol name="north_east" size={16} />} onClick={() => pick(tool === 'arrow' ? undefined : 'arrow')}>Add arrow</CustomButton>
        {tool ? <CustomButton variant="outline" size="sm" sx={buttonSm} onClick={() => pick()}>Done</CustomButton> : null}
        <Box component="span" role="status" sx={quietSx}>
          {tool === 'note' ? (point ? 'Write the note below.' : 'Click the place on the page the note is about.') : null}
          {tool === 'arrow' ? (point ? 'Now click where the arrow points.' : 'Click where the arrow starts.') : null}
          {tool ? ' With the keyboard: Tab to the page, arrow keys to move, Enter to place.' : null}
        </Box>
      </Box>

      <Box sx={sheetSx(Boolean(tool))} onClick={tool ? click : undefined} {...(tool ? { tabIndex: 0, role: 'group', 'aria-label': 'Fax page. Arrow keys move the mark, Enter places it.', onKeyDown: key } : {})}>
        <Box sx={[paperSx, { mt: 0 }] as never}>
          <strong>{page.head}</strong>
          <Box sx={page.unreadable ? { filter: 'blur(2.5px)', opacity: 0.45 } : undefined}>
            <Box sx={paperRuleSx}>{page.sub}</Box>
            {page.lines.map(([label, value]) => (
              <Box key={label} sx={paperLineSx(label === marked)}>
                <span>{label}</span>
                <strong>{value}</strong>
              </Box>
            ))}
            <Box sx={{ mt: '16px' }}>{page.note}</Box>
          </Box>
        </Box>
        <Box component="svg" aria-hidden sx={arrowLayerSx}>
          <defs>
            <marker id={`head-${pageKey}`} markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
              <path d="M0,0 L8,4 L0,8 Z" fill={INK} />
            </marker>
          </defs>
          {marks.map((mark) => (mark.kind === 'arrow'
            ? <line key={mark.id} x1={`${mark.x}%`} y1={`${mark.y}%`} x2={`${mark.to.x}%`} y2={`${mark.to.y}%`} stroke={INK} strokeWidth="2.5" markerEnd={`url(#head-${pageKey})`} />
            : null))}
        </Box>
        {marks.map((mark) => (mark.kind === 'note' ? <Box key={mark.id} component="span" title={mark.text} sx={pinSx(mark)}>{noteNumber(marks, mark.id)}</Box> : null))}
        {point ? <Box component="span" aria-hidden sx={pointSx(point)} /> : null}
        {tool && keyMark ? <Box component="span" aria-hidden sx={keyMarkSx(keyMark)} /> : null}
      </Box>

      {tool === 'note' && point ? (
        <Box sx={markToolsSx}>
          <Box sx={{ flex: 1, minWidth: 160 }}>
            <CustomInput name={`note-${pageKey}`} placeholder="Note" value={text} maxLength={NOTE_MAX} bgWhite hasError={tried && Boolean(noteError)} errorMessage={tried ? noteError : undefined} onChange={(event) => setText(event.target.value)} />
          </Box>
          <CustomButton size="sm" sx={buttonSm} onClick={() => { setTried(true); if (noteError) return; markup.addNote(point, text); setPoint(undefined); setText(''); setTried(false); }}>Add</CustomButton>
        </Box>
      ) : null}

      {marks.length ? (
        <Box component="ul" aria-label="Marks on this page" sx={markListSx}>
          {marks.map((mark) => (
            <li key={mark.id}>
              <span>{mark.kind === 'note' ? `${noteNumber(marks, mark.id)}. ${mark.text}` : 'Arrow'}</span>
              <IconButton aria-label={mark.kind === 'note' ? `Remove note ${noteNumber(marks, mark.id)}` : 'Remove arrow'} size="small" onClick={() => markup.remove(mark.id)}><MaterialSymbol name="close" size={16} /></IconButton>
            </li>
          ))}
        </Box>
      ) : null}

      {marks.length || copies.length ? (
        <Box sx={{ mt: '10px', display: 'grid', gap: '6px' }}>
          <Box sx={markToolsSx}>
            <CustomButton
              size="sm"
              sx={buttonSm}
              disabled={Boolean(lock)}
              icon={<MaterialSymbol name="done" size={16} />}
              onClick={() => {
                const copy = markup.save(received, chart);
                pick();
                onSuccess(chart ? `${copy.name} saved to ${chart}.` : `${copy.name} saved with this fax. It goes to the chart when the fax is filed.`);
              }}
            >
              Save marked-up copy
            </CustomButton>
            <Box component="span" sx={quietSx}>{lock || (chart ? `Goes to ${chart}, under Documents.` : 'This fax is not filed yet. The copy stays with it and goes to the chart when it is filed.')}</Box>
          </Box>
          {copies.length ? (
            <div>
              <Typography component="h4" sx={headingSx}>Saved copies</Typography>
              {copies.map((copy) => (
                <Box key={copy.name} sx={checkedSx}>
                  <MaterialSymbol name="check_circle" size={16} />
                  {copy.name}: {copy.notes} note{copy.notes === 1 ? '' : 's'}, {copy.arrows} arrow{copy.arrows === 1 ? '' : 's'}. Saved by you at {dayjs(copy.savedAt).format('hh:mm A')}{copy.chart ? `, in ${copy.chart}` : ', with this fax'}.
                </Box>
              ))}
            </div>
          ) : null}
          <Typography sx={[textSx, { fontSize: 12, color: palette.neutral['60'] }] as never}>Simulated. Every save is a new copy with your name and the time. The original fax is never changed.</Typography>
        </Box>
      ) : null}
    </Box>
  );
}
