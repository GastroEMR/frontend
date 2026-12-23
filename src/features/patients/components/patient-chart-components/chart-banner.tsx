import { useState } from 'react';
import { Box, Button, IconButton, Skeleton, Typography } from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import CalendarTodayOutlinedIcon from '@mui/icons-material/CalendarTodayOutlined';
import ChatBubbleOutlineOutlinedIcon from '@mui/icons-material/ChatBubbleOutlineOutlined';
import CloseIcon from '@mui/icons-material/Close';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import ForwardToInboxOutlinedIcon from '@mui/icons-material/ForwardToInboxOutlined';
import InfoOutlinedIcon from '@mui/icons-material/InfoOutlined';
import LanguageOutlinedIcon from '@mui/icons-material/LanguageOutlined';
import MailOutlineIcon from '@mui/icons-material/MailOutline';
import PersonOutlineOutlinedIcon from '@mui/icons-material/PersonOutlineOutlined';
import PhoneOutlinedIcon from '@mui/icons-material/PhoneOutlined';
import PlaceOutlinedIcon from '@mui/icons-material/PlaceOutlined';
import PrintOutlinedIcon from '@mui/icons-material/PrintOutlined';
import { useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { ConfirmationPopUp, EdgeScroller, ProfilePhotoButton } from '../../../../components/common';
import { useSnackbar } from '../../../../hooks/use-snackbar';
import { palette } from '../../../../theme/palette';
import { describeApiError } from '../../../../lib/api-error';
import {
  getPatientsAvatarRetrieveUrl,
  getPatientsListQueryKey,
  getPatientsRetrieveQueryKey,
  usePatientsPartialUpdate,
  usePatientsResendInviteCreate,
} from '../../../../sdk/patients';
import { useChatConversationsCreate } from '../../../../sdk/chat';
import { PATIENT_STATUS_TONE, PORTAL_ACCESS_TONE } from '../../constants/patient-directory-constants';
import { BLANK, PRIORITY_TONE } from '../../constants/patient-chart-constants';
import { usePatientAlertNotes, usePatientNotes } from '../../hooks/use-patient-notes';
import { chartSectionPath } from '../../hooks/use-chart-section';
import { usePatientFlags, type ChartFlag } from '../../hooks/use-patient-flags';
import type { ChartPatient } from '../../types';
import PatientToneChip from '../patient-add-components/patient-tone-chip';
import NoteFormDialog from './note-form-dialog';
import type { NoteFormValues } from './note-form-schema';
import PatientFlagsDialog from './patient-flags-dialog';
import BalanceEntriesDialog from './balance-entries-dialog';
import {
  balanceInfoSx,
  bannerBodySx,
  bannerIdentitySx,
  bannerMrnSx,
  bannerNameRowSx,
  bannerNameSx,
  bannerRightSx,
  bannerSx,
  boxInlineSx,
  boxLabelSx,
  boxValueSx,
  boxesSx,
  detailsGridSx,
  factSx,
  factsGridSx,
  flagAddSx,
  flagChipSx,
  infoBoxSx,
  railButtonSx,
  railSx,
  warnAlertSx,
  warnBoxSx,
  warnEmptySx,
  warnHeadButtonsSx,
  warnHeadSx,
  warnLabelSx,
  warnNoteSx,
} from './patient-chart-styles';
import PermissionGate from '../../../auth/components/permission-gate';

function Fact({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <Box sx={factSx} title={`${label}: ${value}`}>
      {icon}
      <span>{value}</span>
    </Box>
  );
}

function Pair({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <Box>
      <Typography sx={boxLabelSx}>{label}</Typography>
      <Typography component="div" sx={boxValueSx}>{value}</Typography>
    </Box>
  );
}

/** The "i" beside Credit: opens the payments behind it (needs the chart's billing read). */
function CreditInfo({ onOpen }: { onOpen: () => void }) {
  return (
    <PermissionGate permission="chart.view_billing">
      <IconButton size="small" aria-label="Show credit entries" title="Show credit entries" data-no-print onClick={onOpen} sx={balanceInfoSx}>
        <InfoOutlinedIcon />
      </IconButton>
    </PermissionGate>
  );
}

/**
 * Who this chart is, at a glance: identity and contact facts on the left, the
 * two desk read-outs beside them, chart-wide actions on the rail.
 *
 * THE FLAGS ARE REAL. They were five hardcoded strings whose "Add flag" button
 * did nothing and whose remove only changed local state, so a removed chip came
 * back on reload — the catalogue existed in Settings, but nothing joined a
 * label to a chart. Last visit and portal come off the patient detail; the
 * quick note is the chart's newest note and the trigger its top active alert,
 * both through the same hooks the Notes module uses.
 */
export default function ChartBanner({ patient }: { patient: ChartPatient }) {
  const { showSuccess, showError, snackbar } = useSnackbar();
  const queryClient = useQueryClient();
  const resendInvite = usePatientsResendInviteCreate({
    mutation: {
      onSuccess: (response) => {
        showSuccess(response.data?.message ?? 'Set-password email sent.');
        // The flag comes off once the patient sets a password; refetch so
        // a stale "pending" cannot outlive the record.
        void queryClient.invalidateQueries({ queryKey: getPatientsRetrieveQueryKey(patient.uuid) });
      },
      onError: (error) => showError(describeApiError(error, 'Could not resend the email.')),
    },
  });
  const savePhoto = usePatientsPartialUpdate();
  const {
    flags, catalogue, hasCatalogue, add, remove, isSaving, isLoading: flagsLoading,
  } = usePatientFlags(patient.uuid);
  const [flagsOpen, setFlagsOpen] = useState(false);
  /* Taking a flag off the banner is one click on a chip and there is no undo —
   * the chip's X asks first, and the flag it is asking about is what gets
   * removed when the answer comes back. */
  const [removingFlag, setRemovingFlag] = useState<ChartFlag | null>(null);

  /*
   * The dialog hands back the list it wants; the difference against the chart
   * is what gets written. Adds send the label's uuid, removes the assignment's
   * — the two lists are keyed differently, which is why both live on the row.
   */
  const saveFlags = async (next: ChartFlag[]) => {
    const wanted = new Set(next.map((flag) => flag.flagUuid));
    const pinned = new Set(flags.map((flag) => flag.flagUuid));
    const added = next.filter((flag) => !pinned.has(flag.flagUuid));
    const removed = flags.filter((flag) => !wanted.has(flag.flagUuid));
    try {
      await Promise.all([
        ...added.map((flag) => add(flag.flagUuid)),
        ...removed.map((flag) => remove(flag.uuid)),
      ]);
      setFlagsOpen(false);
      // Saving with nothing changed wrote nothing, so there is nothing to confirm.
      if (added.length && removed.length) showSuccess('Flags updated successfully.');
      else if (added.length) showSuccess(`${added.length === 1 ? 'Flag' : 'Flags'} added successfully.`);
      else if (removed.length) showSuccess(`${removed.length === 1 ? 'Flag' : 'Flags'} removed successfully.`);
    } catch (error) {
      showError(describeApiError(error, 'Could not save the flags. Try again.'));
    }
  };
  const navigate = useNavigate();
  // Opens (or reuses — the API returns the existing 1:1) this patient's thread in Communication › Chat (KAN-2038).
  const messagePatient = useChatConversationsCreate({
    mutation: {
      onSuccess: (response) => navigate(`/communications/chat?thread=${response.data.id}`),
      onError: (error) => showError(describeApiError(error, 'Could not open a chat with this patient.')),
    },
  });
  const notes = usePatientNotes(patient.uuid);
  const alerts = usePatientAlertNotes(patient.uuid);
  const [noteDialog, setNoteDialog] = useState<'note' | 'alert' | null>(null);
  const [creditOpen, setCreditOpen] = useState(false);
  const quickNote = notes.notes[0];
  const topAlert = alerts.activeAlerts[0];
  const moreAlerts = Math.max(alerts.activeAlerts.length - 1, 0);

  const saveNote = (values: NoteFormValues) => {
    const isAlert = noteDialog === 'alert';
    const noun = isAlert ? 'Alert note' : 'Note';
    const request = isAlert
      ? alerts.create({ text: values.text, visible_at: values.visibleAt, priority: values.priority })
      : quickNote
        ? notes.update(quickNote.uuid, values.text)
        : notes.create(values.text);
    request
      .then(() => {
        showSuccess(`${noun} ${!isAlert && quickNote ? 'updated' : 'added'} successfully.`);
        setNoteDialog(null);
      })
      .catch((error) => showError(describeApiError(error, `Could not save the ${noun.toLowerCase()}.`)));
  };

  return (
    <Box component="section" aria-label="Patient summary" sx={bannerSx}>
      <Box sx={bannerIdentitySx}>
        <ProfilePhotoButton
          firstName={patient.firstName}
          lastName={patient.lastName}
          size={72}
          path={patient.avatarUrl ? getPatientsAvatarRetrieveUrl(patient.uuid) : null}
          version={patient.avatarUrl}
          onSave={(avatarUrl) =>
            savePhoto.mutateAsync({ uuid: patient.uuid, data: { avatar_url: avatarUrl } }).then(() => {
              void queryClient.invalidateQueries({ queryKey: getPatientsRetrieveQueryKey(patient.uuid) });
              // The directory row shows the same photo.
              void queryClient.invalidateQueries({ queryKey: getPatientsListQueryKey() });
            })
          }
        />
        <Box sx={bannerBodySx}>
          <Box sx={bannerNameRowSx}>
            <Typography component="h1" sx={bannerNameSx}>
              {patient.fullName} <Box component="span" sx={bannerMrnSx}>({patient.mrn})</Box>
            </Typography>
            {patient.isMinor && <PatientToneChip label="Minor" tone="warning" />}
            {patient.inCollections && <PatientToneChip label="In collections" tone="negative" />}
            <PatientToneChip label={patient.status} tone={PATIENT_STATUS_TONE[patient.status]} />
            {/* The label's own colour as the chip's fill — that is what the
                clinician chose it for, and a row of identical grey chips is
                the thing a flag exists not to be. A chart can carry more chips
                than the row has room for, so they sit in a strip that scrolls
                sideways with a chevron at whichever edge still hides some. */}
            {flagsLoading && (
              <>
                <Skeleton variant="rounded" width={72} height={24} sx={{ borderRadius: 999 }} />
                <Skeleton variant="rounded" width={72} height={24} sx={{ borderRadius: 999 }} />
              </>
            )}
            {flags.length > 0 && (
              <EdgeScroller
                aria-label="Patient flags"
                step={120}
                // Only as wide as its chips, so the + that follows sits beside
                // the last one; it shrinks (and scrolls) rather than growing
                // to push the + to the corner, and never drops to a new line.
                sx={{ flex: '0 1 auto', minWidth: 0 }}
                contentSx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}
                fadeColor={palette.solid.white}
              >
                {flags.map((flag) => (
                  <Box
                    key={flag.uuid}
                    component="span"
                    sx={{
                      ...flagChipSx,
                      flexShrink: 0,
                      backgroundColor: `${flag.color}1A`,
                      borderColor: flag.color,
                      color: flag.color,
                    }}
                  >
                    {flag.name}
                    <PermissionGate permission="chart.manage_flags">
                      <IconButton
                        size="small"
                        aria-label={`Remove ${flag.name} flag`}
                        disabled={isSaving || patient.locked}
                        onClick={() => setRemovingFlag(flag)}
                      >
                        <CloseIcon />
                      </IconButton>
                    </PermissionGate>
                  </Box>
                ))}
              </EdgeScroller>
            )}
            <PermissionGate permission="chart.manage_flags">
              <IconButton
                size="small"
                aria-label="Add flag"
                data-no-print
                disabled={isSaving || patient.locked}
                onClick={() =>
                  hasCatalogue || flags.length > 0
                    ? setFlagsOpen(true)
                    : // Nobody has made one yet: a sentence pointing at where
                      // flags come from, not a dead click.
                      showError('The practice has no patient flags yet — add one in Settings → Provider.')
                }
                sx={flagAddSx}
              >
                <AddIcon />
              </IconButton>
            </PermissionGate>

            <ConfirmationPopUp
              open={removingFlag !== null}
              onClose={() => setRemovingFlag(null)}
              onConfirm={() => {
                const flag = removingFlag;
                setRemovingFlag(null);
                if (flag) {
                  remove(flag.uuid)
                    .then(() => showSuccess('Flag removed successfully.'))
                    .catch(() => showError('Could not remove that flag. Try again.'));
                }
              }}
              destructive
              confirmLabel="Remove"
              title="Remove Flag?"
              message={`Are you sure you want to remove the "${removingFlag?.name ?? ''}" flag from this patient?`}
            />

            {flagsOpen && (
              <PatientFlagsDialog
                flags={flags}
                catalogue={catalogue}
                isSaving={isSaving}
                onClose={() => setFlagsOpen(false)}
                onSave={saveFlags}
              />
            )}
          </Box>

          <Box sx={factsGridSx}>
            <Fact icon={<CalendarTodayOutlinedIcon />} label="Date of birth" value={patient.dobLabel} />
            <Fact icon={<PersonOutlineOutlinedIcon />} label="Gender" value={patient.birthSex} />
            <Fact icon={<LanguageOutlinedIcon />} label="Language" value={patient.language} />
            <Fact icon={<PhoneOutlinedIcon />} label="Phone" value={patient.mobilePhone} />
            <Fact icon={<MailOutlineIcon />} label="Email" value={patient.email} />
            <Fact icon={<PlaceOutlinedIcon />} label="Address" value={patient.address} />
          </Box>
        </Box>
      </Box>

      <Box sx={bannerRightSx}>
        <Box sx={boxesSx}>
          <Box sx={infoBoxSx}>
            <Box sx={detailsGridSx}>
              <Pair label="Last Provider" value={patient.lastSigned} />
              <Pair
                label="Patient Balance"
                value={patient.balance ? (
                  <>
                    Debit {patient.balance.debit}
                    {patient.balance.credit && (
                      <> · Credit {patient.balance.credit}<CreditInfo onOpen={() => setCreditOpen(true)} /></>
                    )}
                  </>
                ) : BLANK}
              />
              {/* Stays open after a refund that uses up the credit, so the toast and the Refunded line are seen. */}
              {creditOpen && patient.balance && (
                <BalanceEntriesDialog
                  patientUuid={patient.uuid}
                  credit={patient.balance.credit ?? '$0.00'}
                  creditAmount={patient.balance.creditAmount}
                  onClose={() => setCreditOpen(false)}
                />
              )}
              <Pair label="Last Visit" value={patient.lastVisit} />
              <Pair label="Insurance" value={BLANK} />
            </Box>
            <Box sx={boxInlineSx}>
              <Typography sx={boxLabelSx}>Portal Access</Typography>
              <PatientToneChip label={patient.portal} tone={PORTAL_ACCESS_TONE[patient.portal]} />
            </Box>
          </Box>

          <Box sx={warnBoxSx}>
            <Box sx={warnHeadSx}>
              <Typography sx={warnLabelSx}>
                Special Triggers {moreAlerts > 0 && <b>+{moreAlerts}</b>}
              </Typography>
              <Box sx={warnHeadButtonsSx} data-no-print>
                <PermissionGate permission="chart.add_staff_note">
                  <IconButton aria-label={quickNote ? 'Edit quick note' : 'Add quick note'} disabled={patient.locked} onClick={() => setNoteDialog('note')}>
                    <EditOutlinedIcon />
                  </IconButton>
                </PermissionGate>
                <PermissionGate permission="chart.add_notes">
                  <IconButton aria-label="Add alert note" disabled={patient.locked} onClick={() => setNoteDialog('alert')}>
                    <AddIcon />
                  </IconButton>
                </PermissionGate>
              </Box>
            </Box>
            {alerts.isLoading ? (
              <Skeleton variant="text" width="70%" />
            ) : topAlert ? (
              <Button variant="text" disableRipple sx={warnAlertSx} disabled={patient.locked} onClick={() => navigate(chartSectionPath(patient.uuid, 'notes', 'alerts'))}>
                <PatientToneChip label={topAlert.priority} tone={PRIORITY_TONE[topAlert.priority]} />
                <span>{topAlert.text}</span>
              </Button>
            ) : (
              <Typography sx={warnEmptySx}>No active alerts.</Typography>
            )}
            <Typography sx={warnNoteSx}>
              {notes.isLoading ? <Skeleton variant="text" width="85%" /> : (quickNote?.text ?? 'No notes yet.')}
            </Typography>
            {noteDialog && (
              <NoteFormDialog
                title={noteDialog === 'alert' ? 'Add Alert Note' : quickNote ? 'Edit Note' : 'Add Note'}
                alert={noteDialog === 'alert'}
                initial={noteDialog === 'note' && quickNote ? { text: quickNote.text } : undefined}
                saving={noteDialog === 'alert' ? alerts.isSaving : notes.isSaving}
                onCancel={() => setNoteDialog(null)}
                onSave={saveNote}
              />
            )}
          </Box>
        </Box>

        <Box sx={railSx} role="group" aria-label="Chart actions" data-no-print>
          <PermissionGate permission="chart.print_chart">
            <IconButton aria-label="Print chart" title="Print chart" sx={railButtonSx} disabled={patient.locked} onClick={() => window.print()}>
              <PrintOutlinedIcon />
            </IconButton>
          </PermissionGate>
          <PermissionGate permission="communications.message_patients">
            <IconButton
              aria-label="Message patient" title="Message patient" sx={railButtonSx}
              disabled={patient.locked || messagePatient.isPending}
              onClick={() => messagePatient.mutate({ data: { recipient_id: patient.userUuid } })}
            >
              <ChatBubbleOutlineOutlinedIcon />
            </IconButton>
          </PermissionGate>
          {/* Only while the invite's recipient has never set a password — after
              that it is "Forgot password", and the server refuses this anyway. */}
          {patient.invitePending && (
            <IconButton
              aria-label="Resend set password email"
              title="Resend set password email"
              sx={railButtonSx}
              disabled={patient.locked || resendInvite.isPending}
              onClick={() => resendInvite.mutate({ uuid: patient.uuid })}
            >
              <ForwardToInboxOutlinedIcon />
            </IconButton>
          )}
        </Box>
      </Box>
      {snackbar}
    </Box>
  );
}
