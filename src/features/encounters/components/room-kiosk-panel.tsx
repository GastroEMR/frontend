import { useEffect, useRef } from 'react';
import { Box, IconButton, Typography } from '@mui/material';
import { Link } from 'react-router-dom';
import { CustomButton, MaterialSymbol } from '../../../components/common';
import { formatTime } from '../../../lib/formatters';
import { palette } from '../../../theme/palette';
import { AgentPill, TonePill } from '../../referrals/components/referral-badges';
import { buttonMd } from '../../referrals/components/referral-control-styles';
import { agentFootSx, agentHeadSx, agentScrollSx, boxSx, checkedSx, effectsSx, headingSx, quietSx, textSx, titleSx } from '../../referrals/components/referral-fax-agent-styles';
import AgentModeNote from '../../settings/components/agent-mode-note';
import type { RoomKioskVisit } from '../data/room-kiosk-data';
import { kioskNotes, kioskStatus, withSession, type KioskStatus, type RoomKioskRun } from '../hooks/use-room-kiosk';

const PILL: Record<KioskStatus, Parameters<typeof AgentPill>[0]> = {
  none: { label: 'Kiosk not used', tone: 'neutral' },
  check: { label: 'Notes to check', tone: 'warning' },
  added: { label: 'In the chart', tone: 'success' },
  alone: { label: 'Added by agent', tone: 'info' },
};

/**
 * Beside the visit note: what the patient entered on the exam-room kiosk, as notes, and the visit's time markers.
 * With staff, the MA checks the notes and presses "Add to chart". Fully autonomous, the agent adds them alone.
 * A design on sample data (`data/room-kiosk-data.ts`): no tablet is used.
 */
export default function RoomKioskPanel({ visit, visitId, patient, run, canAdd, onSummary, onClose, onSuccess }: {
  visit: RoomKioskVisit;
  /** The appointment: the patient page is opened for it. */
  visitId: string;
  patient: string;
  run: RoomKioskRun;
  /** Whoever may write this visit's note may add the notes to the chart. */
  canAdd: boolean;
  /** Opens the one summary: these notes with the past history and previous visit notes. None when there is no summary. */
  onSummary?: () => void;
  onClose: () => void;
  onSuccess: (message: string) => void;
}) {
  const panel = useRef<HTMLElement>(null);
  const shown = withSession(visit, run.state);
  const status = kioskStatus(visit, run.state, run.mode);
  const notes = shown.answers ? kioskNotes(shown.answers) : undefined;
  const { roomedBy, roomedAt, kioskStartedAt, clinicianInAt, clinicianOutAt } = shown.markers;
  const markers: [string, string | undefined][] = [
    ['Taken from the lobby to the room', roomedAt && `${roomedAt}, by ${roomedBy}`],
    ['Kiosk started', kioskStartedAt],
    ['Clinician entered', clinicianInAt],
    ['Clinician finished', clinicianOutAt],
  ];

  // On a phone the panel sits under the note.
  useEffect(() => { panel.current?.scrollIntoView({ block: 'nearest' }); }, []);

  return (
    <Box component="section" ref={panel} aria-label="Room kiosk" sx={{ minHeight: { xs: 480, md: 0 }, display: 'flex', flexDirection: 'column', overflow: 'hidden', backgroundColor: palette.solid.white, borderLeft: { md: `1px solid ${palette.neutral['10']}` }, borderTop: { xs: `1px solid ${palette.neutral['10']}`, md: 0 } }}>
      <Box sx={agentHeadSx}>
        <Typography component="h2" sx={headingSx}>Room kiosk</Typography>
        <AgentPill {...PILL[status]} />
        <Box sx={{ ml: 'auto', flex: 'none', display: 'flex', alignItems: 'center', gap: 0.5 }}>
          <TonePill tone="neutral" label="Simulated" />
          <IconButton aria-label="Close Room kiosk" size="small" onClick={onClose}><MaterialSymbol name="close" size={20} /></IconButton>
        </Box>
        <AgentModeNote agent="room-kiosk" name="The in-room kiosk" alone="It adds the patient's notes to the chart with no check by the MA." />
      </Box>

      <Box sx={agentScrollSx}>
        <Box component="section" aria-label="Time markers" sx={effectsSx}>
          <Typography component="h4" sx={headingSx}>Time markers</Typography>
          <ul>
            {markers.map(([label, value]) => <li key={label}>{label}: {value ?? 'Not yet'}</li>)}
          </ul>
        </Box>

        {notes ? (
          <>
            <div>
              <Typography component="h3" sx={titleSx}>{status === 'check' ? 'Check the notes before they go into the chart' : `The notes are in ${patient}'s chart`}</Typography>
              <Typography sx={textSx}>
                {status === 'check' ? `${patient} entered this on the kiosk in the exam room.`
                  : status === 'alone' ? 'Added by the agent alone. They are marked as entered by the patient.'
                    : `Checked and added${shown.addedBy ? ` by ${shown.addedBy}` : run.state.addedAt ? ` at ${formatTime(run.state.addedAt)}` : ''}. They are marked as entered by the patient.`}
              </Typography>
            </div>
            <Box component="section" aria-label="History changes" sx={boxSx}>
              <Typography component="h4" sx={headingSx}>History changes</Typography>
              <Box component="ul" sx={[textSx, { m: 0, pl: 2.25, display: 'grid', gap: 0.5 }] as never}>{notes.history.map((line) => <li key={line}>{line}</li>)}</Box>
            </Box>
            <Box component="section" aria-label="Symptoms" sx={boxSx}>
              <Typography component="h4" sx={headingSx}>Symptoms</Typography>
              <Box component="ul" sx={[textSx, { m: 0, pl: 2.25, display: 'grid', gap: 0.5 }] as never}>{notes.symptoms.map((line) => <li key={line}>{line}</li>)}</Box>
            </Box>
            <Typography sx={quietSx}>Sample questions. The clinic supplies the final ones.</Typography>
          </>
        ) : (
          <div>
            <Typography component="h3" sx={titleSx}>{kioskStartedAt ? 'The patient is answering on the kiosk' : 'The kiosk was not used yet'}</Typography>
            <Typography sx={textSx}>{kioskStartedAt ? 'The notes show here when the patient finishes.' : 'The patient starts on the tablet in the exam room. The chart summary is shown alone until then.'}</Typography>
          </div>
        )}
      </Box>

      <Box sx={agentFootSx}>
        {status === 'check' && canAdd ? <CustomButton sx={buttonMd} onClick={() => { run.addToChart(); onSuccess('Kiosk notes added to the chart.'); }}>Add to chart</CustomButton> : null}
        {status === 'added' || status === 'alone' ? (
          <>
            <Box sx={checkedSx}><MaterialSymbol name="check_circle" size={16} />In the chart</Box>
            {onSummary ? <CustomButton variant="outline" sx={buttonMd} onClick={onSummary}>Open the summary</CustomButton> : null}
          </>
        ) : null}
        <Link to={`/room-kiosk?visit=${visitId}`}><CustomButton variant="outline" sx={buttonMd}>Open the patient page</CustomButton></Link>
      </Box>
    </Box>
  );
}
