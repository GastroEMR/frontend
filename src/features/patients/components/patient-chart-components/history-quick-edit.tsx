import type { ComponentProps, ComponentType } from 'react';
import { ConfirmationPopUp } from '../../../../components/common';
import { describeApiError } from '../../../../lib/api-error';
import { usePatientMedicalHistory, usePatientSocialHistory, usePatientSurgicalHistory } from '../../hooks/use-patient-history';
import { usePatientAllergies } from '../../hooks/use-patient-allergies';
import { usePatientDiagnoses } from '../../hooks/use-patient-diagnoses';
import AllergyFormDialog from './allergy-form-dialog';
import type { AllergyFormValues } from './allergy-form-schema';
import DiagnosisFormDialog from './diagnosis-form-dialog';
import type { DiagnosisFormValues } from './diagnosis-form-schema';
import { allergyBody, diagnosisBody, medicalBody, socialBody, surgicalBody } from './history-bodies';
import { MedicalHistoryDialog, SocialHistoryDialog, SurgicalHistoryDialog } from './history-form-dialogs';
import type { MedicalHistoryValues, SocialHistoryValues, SurgicalHistoryValues } from './history-form-schemas';

export type HistoryKind = 'diagnosis' | 'allergies' | 'medical' | 'surgical' | 'social';
export type HistoryPending = { kind: 'add' } | { kind: 'edit' | 'delete'; uuid: string };

export interface HistoryQuickEditProps {
  kind: HistoryKind;
  patientUuid: string;
  /** The visit a new entry is filed under (the rail's Add links it, as an encounter does). */
  appointmentUuid: string;
  pending: HistoryPending;
  onClose: () => void;
  /** Called after any write, so the caller can refresh what it shows. */
  onSaved: (message: string) => void;
  onError: (message: string) => void;
}

// Every row of a section, so the one being edited is always in hand.
const ALL = { page: 1, page_size: 100 };

interface Kit<Row extends { uuid: string }, Body> {
  rows: Row[];
  isSaving: boolean;
  create: (data: Body & { appointment: string }) => Promise<unknown>;
  update: (uuid: string, data: Body) => Promise<unknown>;
  remove: (uuid: string) => Promise<unknown>;
}

interface DialogShape<V> { initial?: V; saving: boolean; onCancel: () => void; onSave: (values: V) => Promise<unknown> }

function Editor<Row extends { uuid: string }, V, Body>({ kit, noun, bodyOf, Dialog, extra, ...p }: HistoryQuickEditProps & {
  kit: Kit<Row, Body>;
  noun: string;
  bodyOf: (values: V) => Body;
  Dialog: ComponentType<DialogShape<V>>;
  /** Fields only a new entry carries (a social answer's question). */
  extra?: (values: V) => object;
}) {
  const { pending, appointmentUuid, onClose, onSaved, onError } = p;
  const row = pending.kind === 'add' ? undefined : kit.rows.find((r) => r.uuid === pending.uuid);
  if (pending.kind === 'delete') {
    return (
      <ConfirmationPopUp
        open destructive title={`Delete ${noun}?`} confirmLabel="Delete" loading={kit.isSaving} onClose={onClose}
        message={`Are you sure you want to delete this ${noun.toLowerCase()}? This action cannot be undone.`}
        onConfirm={() => kit.remove(pending.uuid).then(() => onSaved(`${noun} deleted successfully.`))
          .catch((error) => onError(describeApiError(error, "We couldn't delete the record. Please try again.")))}
      />
    );
  }
  // An edit waits for its row; the list is usually already cached.
  if (pending.kind === 'edit' && !row) return null;
  return (
    <Dialog
      initial={row as unknown as V | undefined}
      saving={kit.isSaving}
      onCancel={onClose}
      onSave={(values) => (row
        ? kit.update(row.uuid, bodyOf(values))
        : kit.create({ ...bodyOf(values), ...extra?.(values), appointment: appointmentUuid } as Body & { appointment: string })
      ).then(() => onSaved(`${noun} ${row ? 'updated' : 'added'} successfully.`))}
    />
  );
}

/** The chart's History add / edit / delete dialogs, for the encounter rail's cards (Medical, Surgical, Social). */
export default function HistoryQuickEdit(props: HistoryQuickEditProps) {
  if (props.kind === 'diagnosis') return <Diagnosis {...props} />;
  if (props.kind === 'allergies') return <Allergies {...props} />;
  if (props.kind === 'medical') return <Medical {...props} />;
  if (props.kind === 'surgical') return <Surgical {...props} />;
  return <Social {...props} />;
}

function Diagnosis(p: HistoryQuickEditProps) {
  const kit = usePatientDiagnoses(p.patientUuid, '', ALL);
  return <Editor<{ uuid: string }, DiagnosisFormValues, object> {...p} kit={kit as never} noun="Diagnosis" bodyOf={diagnosisBody} Dialog={DiagnosisFormDialog as never} />;
}

function Allergies(p: HistoryQuickEditProps) {
  const kit = usePatientAllergies(p.patientUuid, '', ALL);
  return <Editor<{ uuid: string }, AllergyFormValues, object> {...p} kit={kit as never} noun="Allergy" bodyOf={allergyBody} Dialog={((d) => <AllergyFormDialog {...(d as unknown as ComponentProps<typeof AllergyFormDialog>)} born="" />) as ComponentType<DialogShape<AllergyFormValues>>} />;
}

function Medical(p: HistoryQuickEditProps) {
  const kit = usePatientMedicalHistory(p.patientUuid, ALL);
  return <Editor<{ uuid: string }, MedicalHistoryValues, object> {...p} kit={kit as never} noun="Condition" bodyOf={medicalBody} Dialog={MedicalHistoryDialog} />;
}

function Surgical(p: HistoryQuickEditProps) {
  const kit = usePatientSurgicalHistory(p.patientUuid, ALL);
  return <Editor<{ uuid: string }, SurgicalHistoryValues, object> {...p} kit={kit as never} noun="Procedure" bodyOf={surgicalBody} Dialog={SurgicalHistoryDialog} />;
}

function Social(p: HistoryQuickEditProps) {
  const kit = usePatientSocialHistory(p.patientUuid, ALL);
  return (
    <Editor<{ uuid: string }, SocialHistoryValues, object>
      {...p} kit={kit as never} noun="Answer" bodyOf={socialBody} Dialog={SocialHistoryDialog}
      extra={(values) => ({ problem_type: values.problemType })}
    />
  );
}
