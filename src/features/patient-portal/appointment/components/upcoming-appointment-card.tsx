import dayjs from '../../../../lib/dayjs';
import { rescheduleWindowLabel } from '../../../../lib/reschedule-request';
import { Box, IconButton, Link, Tooltip, Typography } from '@mui/material';
import { Link as RouterLink } from 'react-router-dom';
import { CustomButton, MaterialSymbol, type MaterialSymbolName } from '../../../../components/common';
import type { PortalAppointment } from '../../../../sdk/schemas';
import { palette } from '../../../../theme/palette';
import PortalTag from '../../components/portal-tag';
import { nearnessLabel } from '../utils/appointment-format';
import CancellationPolicyNote from './cancellation-policy-note';
import { cardFooterSx, factRowSx, factSx, footerActionsSx, intakeLinkSx, joinIconSx, upcomingCardSx } from './appointment-styles';
import { DATE_FORMAT, TIME_FORMAT } from '../../../../lib/formatters';

function Fact({ icon, children }: { icon: MaterialSymbolName; children: React.ReactNode }) {
  return (
    <Box sx={factSx}>
      <MaterialSymbol name={icon} size={16} color={palette.text.secondary} />
      <Typography component="span" noWrap sx={{ fontSize: 14, color: palette.text.primary }}>
        {children}
      </Typography>
    </Box>
  );
}

/** One upcoming visit: when, with whom, where and why, plus what the patient can do about it. */
export default function UpcomingAppointmentCard({ appointment: a, onReschedule, onCancel, rescheduleBlocked }: {
  appointment: PortalAppointment;
  /** Opens the page's "Request a new time?" confirm. */
  onReschedule: () => void;
  /** Opens the page's "Cancel this appointment?" dialog. */
  onCancel: () => void;
  /** The account is in collections: asking for a new time is refused until it is paid. */
  rescheduleBlocked?: boolean;
}) {
  const virtual = a.visit_mode === 'telehealth';
  const requested = a.status.system_code === 'reschedule_req';

  return (
    <Box sx={upcomingCardSx}>
      <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 1 }}>
        <Typography sx={{ fontSize: 16, fontWeight: 700, color: palette.text.primary }}>
          {dayjs(a.start_datetime).format(`dddd, ${DATE_FORMAT} · ${TIME_FORMAT}`)}
        </Typography>
        <PortalTag label={requested ? a.status.name : nearnessLabel(a.start_datetime)} tone={requested ? 'info' : 'accent'} />
      </Box>
      <Fact icon="stethoscope">
        {a.provider.name}
        {a.provider.specialty && <Box component="span" sx={{ color: palette.text.secondary }}> — {a.provider.specialty}</Box>}
      </Fact>
      <Box sx={factRowSx}>
        <Fact icon={virtual ? 'videocam' : 'location_on'}>
          {virtual ? 'Video visit' : (a.location_address || a.location?.name || 'In person')}
        </Fact>
        <Fact icon="event">
          {virtual ? 'Virtual' : 'In-Person'}
          {a.appointment_type && ` — ${a.appointment_type.name}`} ({a.duration_minutes} Mins)
        </Fact>
      </Box>
      {/* Always shown, even blank, so every card has the same rows and the buttons line up. */}
      <Fact icon="description">
        <Box component="span" sx={{ color: palette.text.secondary }}>Reason for Visit</Box>
        {'  —  '}
        {a.reason || '—'}
      </Fact>
      {a.reschedule_request && (
        <Fact icon="schedule">
          <Box component="span" sx={{ color: palette.text.secondary }}>You asked for</Box>
          {'  —  '}
          {rescheduleWindowLabel(a.reschedule_request)}
        </Fact>
      )}
      <Box sx={cardFooterSx}>
        {a.intake_completed
          ? <PortalTag label="Intake Completed" tone="positive" />
          : <Link component={RouterLink} to="/patient/forms" sx={intakeLinkSx}>Complete Intake Form</Link>}
        <Box sx={footerActionsSx}>
          <CancellationPolicyNote appointment={a} />
          {/* The provider's meeting link, in a new tab (telehealth only, once the practice has added it). */}
          {virtual && a.meeting_link && (
            <Tooltip title="Join Video Visit">
              <IconButton aria-label="Join Video Visit" href={a.meeting_link} target="_blank" rel="noopener noreferrer" sx={joinIconSx}>
                <MaterialSymbol name="videocam" size={18} />
              </IconButton>
            </Tooltip>
          )}
          <CustomButton variant="outline" size="sm" onClick={onCancel}>Cancel Appointment</CustomButton>
          <Tooltip title={rescheduleBlocked && !requested ? 'Your account has an outstanding balance. Please contact the clinic to reschedule.' : ''}>
            <span>
              <CustomButton
                variant="outline"
                size="sm"
                disabled={requested || rescheduleBlocked}
                onClick={onReschedule}
                sx={requested ? undefined : { color: palette.primary.main, borderColor: palette.primary.main }}
              >
                {requested ? 'Reschedule Requested' : 'Reschedule Appointment'}
              </CustomButton>
            </span>
          </Tooltip>
        </Box>
      </Box>
    </Box>
  );
}
