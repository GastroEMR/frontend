import { useState, type ReactNode } from 'react';
import { Box, Button, Skeleton, Typography } from '@mui/material';
import { CustomButton, CustomDrawer, CustomTextArea, DialogFooter, MaterialSymbol, UserAvatar } from '../../../../components/common';
import { describeApiError } from '../../../../lib/api-error';
import { DATETIME_FORMAT, formatDate } from '../../../../lib/formatters';
import { palette } from '../../../../theme/palette';
import PermissionGate from '../../../auth/components/permission-gate';
import { clinicTime } from '../../data/clinic-time';
import { useTriage } from '../../hooks/use-triage';
import {
  PAIN_UNIT,
  painBand,
  takenVitals,
  type TriageDraft,
  type TriageMedication,
  type TriageVitals,
} from '../../constants/triage';
import StatusPill from '../status-pill';
import type { AppointmentRow } from '../../types';
import TriageMedicationDialog from './triage-medication-dialog';
import TriageVitalsDialog from './triage-vitals-dialog';
import {
  bookingLineSx,
  drawerActionsSx,
  markSx,
  painAnchorsSx,
  painReadoutSx,
  painScaleSx,
  painStepSx,
  patientStripSx,
  sectionHeadSx,
  sectionSx,
  sectionTitleSx,
  summaryTableSx,
  summaryUnitSx,
  summaryWrapSx,
} from './triage-styles';
import { MSG } from '../../constants/messages';

const DASH = '—';
const PAIN_STEPS = Array.from({ length: 11 }, (_, n) => n);

/** One step of the pass: its mark, its title, and the one control it offers. */
function Section({
  mark,
  title,
  unit,
  action,
  children,
}: {
  mark: ReactNode;
  title: string;
  unit?: string;
  action?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <Box component="section" sx={sectionSx}>
      <Box sx={sectionHeadSx}>
        {mark}
        <Typography sx={{ ...sectionTitleSx, flex: 1, minWidth: 0 }}>
          {title}
          {unit && (
            <Box component="span" sx={{ ml: 0.75, fontSize: 12, fontWeight: 400, color: palette.text.disabled }}>{unit}</Box>
          )}
        </Typography>
        {action}
      </Box>
      {children}
    </Box>
  );
}

/** The round mark beside a heading: the step's number while it is unanswered,
 *  a tick once it is. Pain's carries no number — it is a reading of the pass,
 *  not a fourth step of it. */
function Mark({ step, done, label }: { step?: number; done: boolean; label: string }) {
  return (
    <Box component="span" sx={markSx(done)} aria-label={done ? `${label}: done` : `${label}: not filled in yet`}>
      {done ? <MaterialSymbol name="done" size={16} /> : step}
    </Box>
  );
}

/** "+ Check Vitals" until the section holds something, "Edit Vitals" after —
 *  a plus beside an answered section is how the answer gets entered twice. */
function OpenButton({ filled, addLabel, editLabel, onClick }: { filled: boolean; addLabel: string; editLabel: string; onClick: () => void }) {
  return (
    <CustomButton
      variant="outline"
      size="sm"
      icon={<MaterialSymbol name={filled ? 'edit' : 'add'} size={16} />}
      onClick={onClick}
    >
      {filled ? editLabel : addLabel}
    </CustomButton>
  );
}

/** What came back from the Check Vitals window, as a flowsheet row: a column
 *  per reading taken, its unit under its name. */
function VitalsSummary({ vitals }: { vitals: TriageVitals }) {
  const taken = takenVitals(vitals);
  if (!taken.length) return null;
  return (
    <Box sx={summaryWrapSx}>
      <Box component="table" sx={summaryTableSx} data-testid="triage-vitals-table">
        <thead>
          <tr>
            {taken.map((field) => (
              <th key={field.key} scope="col">
                {field.short}
                <Box component="span" sx={summaryUnitSx}>{field.unit}</Box>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          <tr>{taken.map((field) => <td key={field.key}>{vitals[field.key]}</td>)}</tr>
        </tbody>
      </Box>
    </Box>
  );
}

/** What the window recorded, as its own row per drug — a nurse reading the
 *  pass back wants the dose and the frequency, not just the name. */
function MedicationsSummary({ medications }: { medications: TriageMedication[] }) {
  if (!medications.length) return null;
  return (
    <Box sx={summaryWrapSx}>
      <Box component="table" sx={summaryTableSx} data-testid="triage-medications-table">
        <thead>
          <tr>
            <th scope="col">Medication</th>
            <th scope="col">Dose</th>
            <th scope="col">Frequency</th>
          </tr>
        </thead>
        <tbody>
          {medications.map((med, index) => (
            <tr key={`${med.medication ?? med.name}-${index}`}>
              <td>{med.name}</td>
              <td>{med.dose || DASH}</td>
              <td>{med.frequency || DASH}</td>
            </tr>
          ))}
        </tbody>
      </Box>
    </Box>
  );
}

/**
 * Triage (design `screens/scheduler.html` → the Triage drawer) — a nurse's pass
 * over a checked-in Clinical visit before the provider's encounter: vitals,
 * pain, current medications and a note, taken against the reason the booking
 * already carries, which the drawer prints rather than asks for.
 *
 * UI only: the draft lives here and is handed to `onSave` with the wording for
 * the toast. Nothing is persisted until the triage endpoints exist.
 *
 * Mounted only while a pass is open — which is what makes each one start
 * blank, with no draft carried over from the patient before.
 */
export default function TriageDrawer({
  appointment,
  onClose,
  onSave,
  onError,
}: {
  appointment: AppointmentRow;
  onClose: () => void;
  /** Draft or complete: the drawer closes either way — a completed pass leaves
   *  the visit Ready for encounter, started from its row (never opened here). */
  onSave: (message: string) => void;
  onError: (message: string) => void;
}) {
  const triage = useTriage(appointment.uuid, appointment.patient.uuid);
  return (
    <CustomDrawer
      open
      onClose={onClose}
      title="Triage"
      drawerWidth={{ xs: '100vw', sm: '90vw', md: '620px' }}
      contentSx={{ display: 'flex', flexDirection: 'column' }}
    >
      {triage.isLoading ? (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Skeleton variant="rounded" height={64} sx={{ borderRadius: '12px' }} />
          <Skeleton variant="rounded" height={120} sx={{ borderRadius: '12px' }} />
          <Skeleton variant="rounded" height={180} sx={{ borderRadius: '12px' }} />
        </Box>
      ) : (
        // Mounted once the saved pass has arrived, so its answers seed the
        // form's own state and a later refetch cannot overwrite typing.
        <TriagePass
          appointment={appointment}
          initial={triage.initial}
          isSaving={triage.isSaving}
          onSave={async (draft, complete) => {
            try {
              await triage.save(draft, complete);
              onSave(complete ? MSG.triageCompleted : MSG.triageDraftSaved);
            } catch (error) {
              onError(describeApiError(error, 'The triage could not be saved.'));
            }
          }}
        />
      )}
    </CustomDrawer>
  );
}

/** The pass itself, once what was saved is known. */
function TriagePass({
  appointment,
  initial,
  isSaving,
  onSave,
}: {
  appointment: AppointmentRow;
  initial: TriageDraft;
  isSaving: boolean;
  onSave: (draft: TriageDraft, complete: boolean) => void;
}) {
  const [draft, setDraft] = useState<TriageDraft>(initial);
  const [vitalsOpen, setVitalsOpen] = useState(false);
  const [medsOpen, setMedsOpen] = useState(false);

  const vitalsTaken = takenVitals(draft.vitals).length > 0;
  const band = draft.pain === '' ? null : painBand(Number(draft.pain));

  return (
    <>
      <Box sx={{ display: 'flex', flexDirection: 'column', flex: 1 }}>
        <Box sx={patientStripSx}>
          <UserAvatar
            firstName={appointment.patient.name.split(' ')[0]}
            lastName={appointment.patient.name.split(' ').slice(1).join(' ')}
            size={40}
          />
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Typography sx={{ fontSize: 16, fontWeight: 600, color: palette.text.primary }}>{appointment.patient.name}</Typography>
            <Typography sx={{ fontSize: 12, color: palette.text.secondary }}>
              MRN {appointment.patient.mrn}{appointment.patient.dob ? ` · DOB ${formatDate(appointment.patient.dob)}` : ''}
            </Typography>
          </Box>
          <StatusPill status={appointment.status} />
        </Box>

        {/* Which visit this is, and what it is for. Printed rather than asked:
            the booking already carries the reason, and a nurse retyping it is
            how the pass and the encounter come to disagree. */}
        <Box sx={{ mb: 2.5 }}>
          <Typography sx={bookingLineSx}>
            {[
              appointment.appointment_type?.name,
              `${clinicTime(appointment.start_datetime, appointment.timezone).format(DATETIME_FORMAT)}`,
              appointment.provider.name,
            ].filter(Boolean).join(' · ')}
          </Typography>
          <Typography sx={{ fontSize: 12, color: palette.text.secondary, mt: 1 }}>Reason For Visit</Typography>
          <Typography sx={{ fontSize: 14, fontWeight: 500, color: palette.text.primary }}>
            {appointment.reason || appointment.indications.map((code) => code.description).join(', ') || DASH}
          </Typography>
        </Box>

        <Section
          mark={<Mark step={1} done={vitalsTaken} label="Vitals" />}
          title="Vitals"
          action={<OpenButton filled={vitalsTaken} addLabel="Check Vitals" editLabel="Edit Vitals" onClick={() => setVitalsOpen(true)} />}
        >
          <VitalsSummary vitals={draft.vitals} />
        </Section>

        {/* Pain stays on the drawer rather than in the Check Vitals window:
            it is the one reading here that routinely changes what happens
            next, and a score you have to open something to see is a score
            nobody reads twice. */}
        <Section
          mark={<Mark done={draft.pain !== ''} label="Pain level" />}
          title="Pain Level"
          unit={PAIN_UNIT}
          action={draft.pain !== '' ? (
            <CustomButton variant="text" size="sm" onClick={() => setDraft((d) => ({ ...d, pain: '' }))}>Clear</CustomButton>
          ) : undefined}
        >
          <Box sx={painScaleSx} role="radiogroup" aria-label="Pain level, 0 to 10">
            {PAIN_STEPS.map((step) => {
              const selected = draft.pain === String(step);
              return (
                <Button
                  key={step}
                  role="radio"
                  aria-checked={selected}
                  aria-label={`${step} out of 10, ${painBand(step).word.toLowerCase()}`}
                  sx={painStepSx(painBand(step).tone, selected)}
                  onClick={() => setDraft((d) => ({ ...d, pain: String(step) }))}
                >
                  {step}
                </Button>
              );
            })}
          </Box>
          <Box sx={painAnchorsSx} aria-hidden>
            <span>No pain</span><span>Moderate</span><span>Worst possible</span>
          </Box>
          {band && (
            <Typography sx={painReadoutSx} aria-live="polite">
              <Box component="strong" sx={{ fontWeight: 600 }}>{draft.pain}/10</Box> {band.word}
            </Typography>
          )}
        </Section>

        <Section
          mark={<Mark step={2} done={draft.medications.length > 0} label="Medications" />}
          title="Current Medication"
          action={(
            <OpenButton
              filled={draft.medications.length > 0}
              addLabel="Add Medication"
              editLabel="Edit Medication"
              onClick={() => setMedsOpen(true)}
            />
          )}
        >
          <MedicationsSummary medications={draft.medications} />
        </Section>

        <Section mark={<Mark step={3} done={draft.note.trim() !== ''} label="Note" />} title="Note">
          <CustomTextArea disableResize
            name="triage-note"
            placeholder="e.g. Came in with her daughter, who has the medication list"
            value={draft.note}
            minRow={3}
            onChange={(e) => setDraft((d) => ({ ...d, note: e.target.value }))}
          />
        </Section>

        <DialogFooter>
        <Box sx={drawerActionsSx}>
          <PermissionGate permission="schedule.triage">
            <CustomButton variant="outline" loading={isSaving} onClick={() => onSave(draft, false)}>
              Save as Draft
            </CustomButton>
          </PermissionGate>
          {/* Completing the pass hands the visit over: the clinician's note is
              the next thing that happens, so this opens it. */}
          <PermissionGate permission="schedule.triage">
            <CustomButton variant="primary" loading={isSaving} onClick={() => onSave(draft, true)}>
              Complete Triage
            </CustomButton>
          </PermissionGate>
        </Box>
        </DialogFooter>
      </Box>

      {vitalsOpen && (
        <TriageVitalsDialog
          vitals={draft.vitals}
          pain={draft.pain}
          onClose={() => setVitalsOpen(false)}
          onSave={(vitals, pain) => { setDraft((d) => ({ ...d, vitals, pain })); setVitalsOpen(false); }}
        />
      )}
      {medsOpen && (
        <TriageMedicationDialog
          medications={draft.medications}
          onClose={() => setMedsOpen(false)}
          onSave={(medications) => { setDraft((d) => ({ ...d, medications })); setMedsOpen(false); }}
        />
      )}
    </>
  );
}
