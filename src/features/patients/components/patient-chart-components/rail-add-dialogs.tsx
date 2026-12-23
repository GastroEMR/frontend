import { ConfirmationPopUp, DocumentUploadDialog, type DocumentUploadValues } from '../../../../components/common';
import { describeApiError } from '../../../../lib/api-error';
import { usePatientDocuments, useUploadPatientDocument } from '../../hooks/use-patient-documents';
import { usePatientVitals } from '../../hooks/use-patient-vitals';
import VitalsFormDialog from './vitals-form-dialog';
import { toVitalBody, type VitalsFormValues } from './vitals-form-schema';

interface AddProps {
  patientUuid: string;
  appointmentUuid: string;
  onClose: () => void;
  onSaved: (message: string) => void;
}

/** Upload a document to the chart from the encounter rail. */
export function DocumentAddDialog({ patientUuid, onClose, onSaved }: AddProps) {
  const { upload, isPending } = useUploadPatientDocument(patientUuid);
  return (
    <DocumentUploadDialog
      saving={isPending}
      onCancel={onClose}
      // A rejection stays in the dialog, under the field it names.
      onSave={(values: DocumentUploadValues) =>
        // The schema has already refused a null file.
        upload({ name: values.name.trim(), documentType: values.documentType, file: values.file!.file })
          .then(() => onSaved('Document uploaded successfully.'))}
    />
  );
}

interface EditProps extends Omit<AddProps, 'appointmentUuid'> {
  /** The row to change or remove, by uuid. */
  pending: { kind: 'edit' | 'delete'; uuid: string };
  onError: (message: string) => void;
}

const asDelete = (props: EditProps, noun: string, remove: (uuid: string) => Promise<unknown>, saving: boolean) => (
  <ConfirmationPopUp
    open destructive title={`Delete ${noun}?`} confirmLabel="Delete" loading={saving} onClose={props.onClose}
    message={`Are you sure you want to delete this ${noun.toLowerCase()}? This action cannot be undone.`}
    onConfirm={() => remove(props.pending.uuid).then(() => props.onSaved(`${noun} deleted successfully.`))
      .catch((error) => props.onError(describeApiError(error, "We couldn't delete the record. Please try again.")))}
  />
);

/** Rename, retype or delete a filed document from the encounter rail. */
export function DocumentEditDialog(props: EditProps) {
  const { documents, update, remove, isSaving } = usePatientDocuments(props.patientUuid, {}, { page: 1, page_size: 100 });
  if (props.pending.kind === 'delete') return asDelete(props, 'Document', remove, isSaving);
  const row = documents.find((doc) => doc.uuid === props.pending.uuid);
  if (!row) return null;
  return (
    <DocumentUploadDialog
      saving={isSaving}
      editing={{ name: row.name, type: row.type }}
      onCancel={props.onClose}
      onSave={(values: DocumentUploadValues) =>
        update(row.uuid, { name: values.name.trim(), documentType: values.documentType }).then(() => props.onSaved('Document updated successfully.'))}
    />
  );
}

/** Edit or delete one vitals set from the encounter rail. */
export function VitalsEditDialog(props: EditProps) {
  const { vitals, update, remove, isSaving } = usePatientVitals(props.patientUuid, undefined, { page: 1, page_size: 10 });
  if (props.pending.kind === 'delete') return asDelete(props, 'Vitals', remove, isSaving);
  const row = vitals.find((set) => set.uuid === props.pending.uuid);
  if (!row) return null;
  return (
    <VitalsFormDialog
      initial={row}
      saving={isSaving}
      onCancel={props.onClose}
      onSave={(values: VitalsFormValues) => update(row.uuid, toVitalBody(values)).then(() => props.onSaved('Vitals updated successfully.'))}
    />
  );
}

/** Record a vitals set for this visit from the encounter rail. */
export function VitalsAddDialog({ patientUuid, appointmentUuid, onClose, onSaved }: AddProps) {
  const { create, isSaving } = usePatientVitals(patientUuid, undefined, { page: 1, page_size: 1 });
  return (
    <VitalsFormDialog
      saving={isSaving}
      onCancel={onClose}
      onSave={(values: VitalsFormValues) => create({ ...toVitalBody(values), appointment: appointmentUuid }).then(() => onSaved('Vitals added successfully.'))}
    />
  );
}
