import { useState, type ReactNode } from 'react';
import { Box, IconButton, Skeleton, Tooltip, Typography } from '@mui/material';
import dayjs from '../../../lib/dayjs';
import EventRepeatOutlinedIcon from '@mui/icons-material/EventRepeatOutlined';
import HowToRegOutlinedIcon from '@mui/icons-material/HowToRegOutlined';
import VideocamOutlinedIcon from '@mui/icons-material/VideocamOutlined';
import CheckIcon from '@mui/icons-material/Check';
import ContentCopyOutlinedIcon from '@mui/icons-material/ContentCopyOutlined';
import { CustomButton, CustomDrawer, DialogFooter, UserAvatar } from '../../../components/common';
import { useSnackbar } from '../../../hooks/use-snackbar';
import { useCopied } from '../../../hooks/use-copied';
import { describeApiError } from '../../../lib/api-error';
import { DATE_FORMAT, DATETIME_FORMAT, formatDate, formatMoney, formatPhone } from '../../../lib/formatters';
import { rescheduleDaysLabel, rescheduleTimesLabel, zoneName } from '../../../lib/reschedule-request';
import { palette } from '../../../theme/palette';
import { useSchedulingAppointmentsRetrieve } from '../../../sdk/scheduling-appointments';
import { CollectPaymentDialog } from '../../billing';
import PermissionGate from '../../auth/components/permission-gate';
import { PatientInterviewButton } from '../../patients';
import { clinicTime } from '../data/clinic-time';
import CareTypeChip from './care-type-chip';
import CoverageDeskLine from './coverage-desk-line';
import { statusStyle } from './schedule-calendar-types';
import EligibilityPanel from './eligibility-panel';
import StatusPill from './status-pill';
import {
  canReschedule, hasProcedureEncounter, isCancelledAppointment, isClosedAppointment, startBlocker, startLabel, startPermission, startTarget,
  cancelBlocker,
} from '../hooks/use-start-encounter';
import type { AppointmentDetailRow } from '../types';

interface AppointmentDetailsDialogProps {
  appointmentUuid: string | null;
  onClose: () => void;
  onReschedule: (appointment: AppointmentDetailRow) => void;
  /** The visit's next step — triage, check-in or the encounter (`useStartVisit`). */
  /** `fromDrawer`: an infusion's Check-In here checks the patient in (Start elsewhere opens this drawer). */
  onStart: (appointment: AppointmentDetailRow, fromDrawer?: boolean) => void;
  onCancel: (appointment: AppointmentDetailRow) => void;
  /** Turn down the patient's reschedule request: the visit keeps its time, back to Scheduled. */
  onCancelRequest: (appointment: AppointmentDetailRow) => void;
}

const DASH = '—';

/** One card of the drawer: a bordered block, optionally headed and with its own action. */
function Card({ title, action, children }: { title?: string; action?: ReactNode; children: ReactNode }) {
  return (
    <Box sx={{ border: `1px solid ${palette.neutral['10']}`, borderRadius: '12px', p: 2 }}>
      {title && (
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1, mb: 1.5 }}>
          <Typography sx={{ fontSize: 15, fontWeight: 600, color: palette.text.primary }}>{title}</Typography>
          {action}
        </Box>
      )}
      {children}
    </Box>
  );
}

/**
 * One cell of the booking card: its label above its value.
 *
 * Label above rather than beside — that is what lets two sit side by side in a
 * drawer this narrow. `wide` spans both columns, for the values that are
 * sentences rather than measurements.
 */
function Field({ label, value, sub, wide }: { label: string; value?: ReactNode; sub?: ReactNode; wide?: boolean }) {
  return (
    <Box sx={{ minWidth: 0, ...(wide ? { gridColumn: '1 / -1' } : null) }}>
      <Typography sx={{ fontSize: 12, fontWeight: 500, color: palette.text.secondary, mb: 0.5 }}>{label}</Typography>
      <Typography component="div" sx={{ fontSize: 14, fontWeight: 500, color: palette.text.primary, overflowWrap: 'anywhere', whiteSpace: 'pre-line' }}>
        {value || DASH}
      </Typography>
      {sub && <Typography component="div" sx={{ fontSize: 12, color: palette.text.secondary }}>{sub}</Typography>}
    </Box>
  );
}

/** One labelled fact under the patient's name: "DOB 30 Oct 1969". */
function Fact({ label, value }: { label: string; value?: string | null }) {
  return (
    <Typography sx={{ fontSize: 13, color: palette.text.secondary, whiteSpace: 'nowrap' }}>
      {label} <Box component="span" sx={{ color: palette.text.primary, fontWeight: 500 }}>{value || DASH}</Box>
    </Typography>
  );
}

/**
 * Appointment Details (design: the scheduler's right-hand drawer) — who is
 * arriving and what they are booked for, read rather than edited: a patient
 * card, the booking's facts, and what the payer has on file.
 *
 * Status is read here, never picked: it moves through the actions in the
 * pinned bar (Check In, Cancel) and Start. Nothing is edited here; the
 * booking's fields change from the list's row menu.
 */
export default function AppointmentDetailsDialog({
  appointmentUuid,
  onClose,
  onReschedule,
  onStart,
  onCancel,
  onCancelRequest,
}: AppointmentDetailsDialogProps) {
  const { showSuccess, showError, snackbar } = useSnackbar();
  const open = Boolean(appointmentUuid);
  // Check-in's Collect Payment: the billing dialog on this visit's copay. Held while eligibility is being checked,
  // and until the copay is re-read from the payer's new answer.
  const [collecting, setCollecting] = useState(false);
  const [checkingEligibility, setCheckingEligibility] = useState(false);
  const query = useSchedulingAppointmentsRetrieve(appointmentUuid ?? '', { query: { enabled: open } });
  const detail = query.data?.data ?? null;
  // The copay (eligibility first) less what was already paid toward it — the same payments billing counts.
  const copayCollected = Number(detail?.copay?.collected ?? 0);
  const copayDue = Math.max(0, Number(detail?.copay?.amount ?? 0) - copayCollected);
  const copayUpdating = checkingEligibility || query.isFetching;

  const closed = !detail || isClosedAppointment(detail);
  // A clinical visit is triaged rather than the desk's check-in and an infusion
  // starts its encounter (design): neither offers Reschedule here. A procedure
  // keeps it beside its check-in run.
  const isProcedure = detail?.care_type === 'procedure';
  // The patient asked for a new time: the desk answers it here, whatever the care type.
  const rescheduleRequested = detail?.status.system_code === 'reschedule_req';
  const isVideoVisit = detail?.visit_mode === 'telehealth';
  const meetingLink = isVideoVisit ? detail?.meeting_link ?? '' : '';
  const { copied, copy } = useCopied();
  const copyLink = () => void copy(meetingLink).then((ok) => (ok ? showSuccess('Meeting link copied.') : showError('The meeting link could not be copied.')));
  const age = detail?.patient.dob ? dayjs().diff(detail.patient.dob, 'year') : null;

  return (
    <CustomDrawer
      open={open}
      onClose={onClose}
      title="Appointment Details"
      drawerWidth={{ xs: '100vw', sm: '90vw', md: '600px' }}
      contentSx={{ display: 'flex', flexDirection: 'column' }}
    >
      {query.isPending || !detail ? (
        query.isError ? (
          <Typography sx={{ color: palette.negative.main }}>{describeApiError(query.error, 'Could not load this appointment.')}</Typography>
        ) : (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Skeleton variant="rounded" height={120} sx={{ borderRadius: '12px' }} />
            <Skeleton variant="rounded" height={88} sx={{ borderRadius: '12px' }} />
            <Skeleton variant="rounded" height={220} sx={{ borderRadius: '12px' }} />
          </Box>
        )
      ) : (
        // Fills the drawer, so the action bar sits at the bottom even when
        // the cards are short, and stays pinned there while long ones scroll.
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, flex: 1 }}>
          {/* When, and what: the facts the desk reads first. The left edge and
              the pill wear the colour the clinic gave this status. */}
          <Box
            sx={{
              borderRadius: '12px',
              p: 2,
              backgroundColor: palette.secondary['10'],
              borderLeft: `4px solid ${statusStyle(detail.status).fg}`,
            }}
          >
            <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 1.5, flexWrap: 'wrap' }}>
              <Box sx={{ minWidth: 0 }}>
                <Typography sx={{ fontSize: 18, fontWeight: 700, color: palette.text.primary }}>
                  {clinicTime(detail.start_datetime, detail.timezone).format(`dddd, ${DATE_FORMAT}`)}
                </Typography>
                <Typography sx={{ fontSize: 14, color: palette.text.secondary, mt: 0.25 }}>
                  {clinicTime(detail.start_datetime, detail.timezone).format('h:mm A')} – {clinicTime(detail.end_datetime, detail.timezone).format('h:mm A')} · {detail.duration_minutes} min
                  {detail.is_instant && (
                    <Box
                      component="span"
                      sx={{ ml: 1, px: 1, py: 0.25, borderRadius: '6px', fontSize: 12, fontWeight: 600, color: palette.primary.main, backgroundColor: palette.primary['00'] }}
                    >
                      Instant
                    </Box>
                  )}
                  {detail.is_double_booked && (
                    <Box
                      component="span"
                      sx={{ ml: 1, px: 1, py: 0.25, borderRadius: '6px', fontSize: 12, fontWeight: 600, color: palette.warning['70'], backgroundColor: palette.warning['01'] }}
                    >
                      Double-booked
                    </Box>
                  )}
                </Typography>
              </Box>
              <StatusPill status={detail.status} />
            </Box>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mt: 1.5, flexWrap: 'wrap' }}>
              <Box
                component="span"
                sx={{ width: 10, height: 10, borderRadius: '50%', flexShrink: 0, backgroundColor: detail.appointment_type?.color_code || palette.neutral['20'] }}
              />
              <Typography sx={{ fontSize: 14, fontWeight: 600, color: palette.text.primary }}>{detail.appointment_type?.name ?? DASH}</Typography>
              <CareTypeChip careType={detail.care_type} />
            </Box>
            {detail.procedure_types.length > 1 && (
              <Typography sx={{ fontSize: 12, color: palette.text.secondary, mt: 0.5 }}>
                {detail.procedure_types.map((t) => t.name).join(' · ')}
              </Typography>
            )}
          </Box>

          <Card>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
              <UserAvatar firstName={detail.patient.name.split(' ')[0]} lastName={detail.patient.name.split(' ').slice(1).join(' ')} size={44} />
              <Box sx={{ minWidth: 0 }}>
                <Typography sx={{ fontSize: 15, fontWeight: 700, color: palette.text.primary }}>{detail.patient.name}</Typography>
                <Typography sx={{ fontSize: 12, color: palette.text.secondary }}>#{detail.patient.mrn}</Typography>
              </Box>
            </Box>
            <Box
              sx={{
                display: 'flex', columnGap: 3, rowGap: 0.5, flexWrap: 'wrap',
                mt: 1.5, pt: 1.5, borderTop: `1px solid ${palette.neutral['10']}`,
              }}
            >
              <Fact label="DOB" value={detail.patient.dob ? formatDate(detail.patient.dob) : null} />
              <Fact label="Age" value={age === null ? null : `${age}Y`} />
              <Fact label="Phone" value={detail.patient.phone ? formatPhone(detail.patient.phone) : null} />
            </Box>
          </Card>

          <CoverageDeskLine appointment={detail} onLeave={onClose} />

          <Card title="Visit">
            <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 2 }}>
              <Field label="Provider" value={detail.provider.name} sub={detail.provider.specialty} />
              {/* A scope cannot be passed down a video call, so a procedure
                  prints where it happens rather than a mode it has only one
                  answer to. */}
              {detail.care_type === 'procedure' ? (
                <Field label="Location" value={detail.location?.name} sub={detail.room_number ? `Room ${detail.room_number}` : null} />
              ) : (
                <Field
                  label="Mode"
                  value={detail.visit_mode === 'telehealth' ? 'Telehealth' : 'In person'}
                  sub={detail.location?.name}
                />
              )}
              {/* The provider's call link, with copy to paste it into a chat or text — only here, not on the schedule row. */}
              {isVideoVisit && (
                <Field
                  label="Meeting Link"
                  wide
                  value={meetingLink && (
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, minWidth: 0 }}>
                      <Box component="a" href={meetingLink} target="_blank" rel="noopener noreferrer" sx={{ color: palette.primary.main, overflowWrap: 'anywhere' }}>
                        {meetingLink}
                      </Box>
                      <Tooltip title={copied ? 'Copied' : 'Copy meeting link'}>
                        <IconButton size="small" aria-label="Copy meeting link" onClick={copyLink}>
                          {copied ? <CheckIcon sx={{ fontSize: 16 }} /> : <ContentCopyOutlinedIcon sx={{ fontSize: 16 }} />}
                        </IconButton>
                      </Tooltip>
                    </Box>
                  )}
                />
              )}
              <Field label="Booked by" value={detail.scheduled_by} />
              {detail.indications.length > 0 && (
                <Field
                  label="Indication (ICD-10 Code)"
                  wide
                  value={detail.indications.map((code) => (
                    <Box key={code.uuid} sx={{ display: 'flex', gap: 1 }}>
                      {/* The code is an identifier and reads as one; its
                          description is prose and is left as prose. */}
                      <Box component="span" sx={{ fontFamily: 'monospace', fontWeight: 600 }}>{code.code}</Box>
                      <span>{code.description}</span>
                    </Box>
                  ))}
                />
              )}
              <Field label="Reason for visit" value={detail.reason} wide />
              {detail.notes && <Field label="Notes" value={detail.notes} wide />}
              {detail.reschedule_reason && (
                <Field
                  label="Reschedule reason"
                  value={detail.reschedule_reason}
                  sub={detail.rescheduled_at ? `on ${clinicTime(detail.rescheduled_at, detail.timezone).format(DATETIME_FORMAT)}` : null}
                  wide
                />
              )}
              {detail.cancellation_reason && (
                <Field
                  label="Cancellation reason"
                  value={detail.cancellation_reason}
                  sub={detail.cancelled_by ? `by ${detail.cancelled_by}` : null}
                  wide
                />
              )}
            </Box>
          </Card>

          {/* Every status, Scheduled and Checked In included: the desk reads or fills the form before the visit. */}
          <Card title="Forms">
            <PatientInterviewButton
              patient={{ uuid: detail.patient.uuid, name: detail.patient.name, mrn: detail.patient.mrn, date_of_birth: detail.patient.dob ?? null }}
              onSuccess={showSuccess}
              onError={showError}
            />
          </Card>

          <Card
            title="Payment"
            action={copayDue > 0 || copayUpdating ? (
              <CustomButton
                variant="text"
                size="sm"
                // Not until the payer has answered: the amount is the eligibility copay (shown as Patient Responsibility).
                disabled={copayUpdating || copayDue <= 0}
                onClick={() => setCollecting(true)}
              >
                Collect Payment
              </CustomButton>
            ) : undefined}
          >
            {detail.copay ? (
              <Box sx={{ display: 'grid', gap: 1, fontSize: 14 }}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 2, color: palette.text.secondary }}>
                  <span>Patient Responsibility — {[detail.copay.payer, detail.copay.plan].filter(Boolean).join(' — ') || 'Insurance on file'}</span>
                  <Box component="span" sx={{ fontWeight: 600, color: palette.text.primary }}>
                    {detail.copay.amount === null ? DASH : formatMoney(Number(detail.copay.amount), { symbol: true })}
                  </Box>
                </Box>
                <Typography sx={{ fontSize: 12, color: palette.text.secondary }}>
                  {copayUpdating ? 'Updating the patient responsibility from the eligibility check…' : detail.copay.source === 'eligibility'
                    ? `From the eligibility check${detail.copay.checked_at ? ` of ${formatDate(detail.copay.checked_at)}` : ''}.`
                    : detail.copay.source === 'policy'
                      ? 'From the copay entered on the policy — run an eligibility check for the payer\'s figure.'
                      : 'No patient responsibility from eligibility or the policy — run an eligibility check.'}
                </Typography>
                {copayCollected > 0 && (
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 2, color: palette.text.secondary }}>
                    <span>Collected</span>
                    <Box component="span" sx={{ fontWeight: 600, color: palette.text.primary }}>
                       {formatMoney(copayCollected, { symbol: true })}
                    </Box>
                  </Box>
                )}
                <Box sx={{ display: 'flex', justifyContent: 'space-between', pt: 1, borderTop: `1px solid ${palette.neutral['10']}`, color: palette.text.primary }}>
                  <span>Due today</span>
                  <Box component="span" sx={{ fontWeight: 700 }}>
                    {formatMoney(copayDue, { symbol: true })}
                  </Box>
                </Box>
              </Box>
            ) : (
              <Typography sx={{ fontSize: 13, color: palette.text.secondary }}>No insurance on file, so no patient responsibility is known.</Typography>
            )}
          </Card>

          <EligibilityPanel
            patient={detail.patient.uuid}
            appointment={detail.uuid}
            request={{ appointment: detail.uuid }}
            onError={showError}
            defaultExpanded
            onRunningChange={setCheckingEligibility}
            // The same copay as the Payment card (and the Collect Payment dialog), refreshed with each check.
            visitCopay={detail.copay ? { amount: detail.copay.amount, source: detail.copay.source, updating: copayUpdating } : null}
            // Check eligibility confirms where the visit is first; a changed setting is saved on the visit after it.
            placeOfService={detail.place_of_service}
            // The visit's network from the payer's answer for its service (what Unbilled and invoicing use), refreshed with each check.
            visitNetwork={{ value: detail.network.value, serviceLabel: detail.network.service_label, updating: copayUpdating }}
            // The copay follows the new answer (the server reads the visit's newest check).
            onChecked={() => void query.refetch()}
          />

          {rescheduleRequested && (
            <Card title="Reschedule Request">
              {detail.reschedule_request ? (
                <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 2 }}>
                  <Field label="Preferred days" value={rescheduleDaysLabel(detail.reschedule_request)} />
                  <Field label="Preferred time" value={rescheduleTimesLabel(detail.reschedule_request)} />
                  <Field label="Requested on" value={formatDate(detail.reschedule_request.requested_at)} />
                  <Field label="Patient's time zone" value={zoneName(detail.reschedule_request.timezone)} />
                  {detail.reschedule_request.note && <Field label="Note from the patient" value={detail.reschedule_request.note} wide />}
                </Box>
              ) : (
                <Typography sx={{ fontSize: 13, color: palette.text.secondary }}>
                  The patient asked for a new time without naming preferred days. Call them to agree on one.
                </Typography>
              )}
            </Card>
          )}

          {/* Pinned to the bottom of the drawer: the destructive action alone on
              the left, the next steps (Reschedule, then Check-in) on the right. */}
          <DialogFooter>
          <Box
            sx={{
              py: 2,
              display: 'flex', flexDirection: 'column', gap: 1.5,
              borderTop: `1px solid ${palette.neutral['10']}`,
            }}
          >
            {/* Outside the note-saved branch below: a provider with the note already
                drafted still needs a way back into the call. Opens in a new tab. */}
            {isVideoVisit && !closed && meetingLink && (
              <PermissionGate permission={['schedule.view_calendar', 'schedule.start_encounter']}>
                <CustomButton
                  variant="primary"
                  fullWidth
                  icon={<VideocamOutlinedIcon sx={{ fontSize: 18 }} />}
                  onClick={() => window.open(meetingLink, '_blank', 'noopener,noreferrer')}
                >
                  Join Video Visit
                </CustomButton>
              </PermissionGate>
            )}
            {/* A visit whose note is signed, or a cancelled one, is read here, not acted on: only
                Close stays. A draft note keeps Start, which reopens it (KAN-1912). */}
            {detail.visit_note_status === 'signed' || isCancelledAppointment(detail) ? (
              <Box sx={{ display: 'flex', justifyContent: 'flex-end' }}>
                <CustomButton variant="outline" onClick={onClose}>Close</CustomButton>
              </Box>
            ) : rescheduleRequested ? (
            // A reschedule request is answered three ways: keep the time (Cancel
            // Request), call the visit off, or move it. Each asks before it acts.
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, flexWrap: { xs: 'wrap', md: 'nowrap' } }}>
              <PermissionGate permission="schedule.cancel_appointment">
                <CustomButton variant="outline-danger" onClick={() => onCancel(detail)}>Cancel Appointment</CustomButton>
              </PermissionGate>
              <Box sx={{ flex: 1 }} />
              <PermissionGate permission="schedule.edit_appointment">
                <CustomButton variant="outline" onClick={() => onCancelRequest(detail)}>Cancel Request</CustomButton>
              </PermissionGate>
              <PermissionGate permission="schedule.edit_appointment">
                <CustomButton
                  variant="primary"
                  icon={<EventRepeatOutlinedIcon sx={{ fontSize: 18 }} />}
                  onClick={() => onReschedule(detail)}
                >
                  Reschedule
                </CustomButton>
              </PermissionGate>
            </Box>
            ) : (
            // One row from md up (the drawer is sized for Cancel · Reschedule · Check In); a phone may wrap.
            // Every care type (design): Cancel · Check-In, then the visit's next step once checked in (KAN-1976).
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, flexWrap: { xs: 'wrap', md: 'nowrap' } }}>
              {/* An action the visit's state rules out (a cancelled visit has no Cancel / Reschedule) is hidden, not greyed. */}
              {!cancelBlocker(detail) && (
                <PermissionGate permission="schedule.cancel_appointment">
                  <CustomButton variant="outline-danger" onClick={() => onCancel(detail)}>Cancel Appointment</CustomButton>
                </PermissionGate>
              )}
              <Box sx={{ flex: 1 }} />
              {isProcedure && canReschedule(detail) && (
                <PermissionGate permission="schedule.edit_appointment">
                  <CustomButton
                    variant="outline"
                    icon={<EventRepeatOutlinedIcon sx={{ fontSize: 18 }} />}
                    onClick={() => onReschedule(detail)}
                  >
                    Reschedule
                  </CustomButton>
                </PermissionGate>
              )}
              {!(detail.visit_note_status ? closed : hasProcedureEncounter(detail) ? false : Boolean(startBlocker(detail))) && (
              <PermissionGate permission={startPermission(detail)}>
                {/* Not before the appointment's day (KAN-1904) — a saved note always reopens. */}
                {/* A checked-out procedure keeps its encounter openable (read-only once closed). */}
                <Tooltip title={!closed && !detail.visit_note_status ? startBlocker(detail) ?? '' : ''}>
                  <span>
                    <CustomButton
                      variant="primary"
                      icon={startTarget(detail) === 'arrive' ? <HowToRegOutlinedIcon sx={{ fontSize: 18 }} /> : undefined}
                      onClick={() => { onClose(); onStart(detail, true); }}
                    >
                      {startLabel(detail)}
                    </CustomButton>
                  </span>
                </Tooltip>
              </PermissionGate>
              )}
            </Box>
            )}
          </Box>
          </DialogFooter>
        </Box>
      )}
      {collecting && detail && (
        <CollectPaymentDialog
          patient={{ uuid: detail.patient.uuid, name: detail.patient.name, mrn: detail.patient.mrn }}
          visit={{ appointment: detail.uuid, due: copayDue.toFixed(2) }}
          onClose={() => setCollecting(false)}
          onPaid={() => { showSuccess('Patient responsibility collected.'); void query.refetch(); }}
          onStripePaid={() => { showSuccess('Patient responsibility paid by card.'); void query.refetch(); }}
        />
      )}
      {snackbar}
    </CustomDrawer>
  );
}
