import type { ReactNode } from 'react';
import { Box } from '@mui/material';
import { zodResolver } from '@hookform/resolvers/zod';
import { Controller, useForm } from 'react-hook-form';
import { fieldErrorsFrom } from '../../../lib/api-error';
import { toSelectItems } from '../../../lib/select-options';
import CustomButton from '../custom-buttons/custom-buttons';
import CustomDialog from '../custom-dialog/custom-dialog';
import CustomFileUpload from '../custom-fileupload/custom-fileupload';
import CustomLabel from '../custom-label/custom-label';
import { RHFInput, RHFSelect } from '../rhf-wrappers';
import {
  DOCUMENT_ACCEPT,
  DOCUMENT_MAX_BYTES,
  DOCUMENT_MAX_LABEL,
  DOCUMENT_NAME_MAX,
  DOCUMENT_TYPES,
  DOCUMENT_TYPES_LABEL,
} from './document-constants';
import {
  documentEditSchema,
  documentUploadSchema,
  emptyDocumentUploadValues,
  type DocumentUploadValues,
} from './document-upload-schema';

/** The API's field names, in the form's terms. */
const FIELD_FOR: Record<string, keyof DocumentUploadValues> = {
  name: 'name',
  document_type: 'documentType',
  file: 'file',
};

/** Label over field — `CustomInput` has no label of its own. */
function FormField({ label, children }: { label: string; children: ReactNode }) {
  return (
    <Box sx={{ minWidth: 0 }}>
      <CustomLabel label={label} isRequired />
      {children}
    </Box>
  );
}

/**
 * Upload Document: what to call it, what kind it is, and the file itself.
 *
 * `editing` reopens the same form over a filed document — the API refiles the
 * row and never replaces its bytes, so the File field is not offered and the
 * schema drops it.
 */
export default function DocumentUploadDialog({
  saving,
  editing,
  onCancel,
  onSave,
}: {
  saving: boolean;
  /** The row being renamed or refiled; absent when a new file is going up. */
  editing?: { name: string; type: string };
  onCancel: () => void;
  /** Rejects on failure, so a server-side field error lands on its field. */
  onSave: (values: DocumentUploadValues) => Promise<unknown>;
}) {
  const { control, handleSubmit, setError, formState: { isDirty } } = useForm<DocumentUploadValues>({
    resolver: zodResolver(editing ? documentEditSchema : documentUploadSchema),
    defaultValues: editing
      ? { ...emptyDocumentUploadValues(), name: editing.name, documentType: editing.type }
      : emptyDocumentUploadValues(),
  });

  const submit = (values: DocumentUploadValues) => {
    onSave(values).catch((error) => {
      for (const [apiField, message] of Object.entries(fieldErrorsFrom(error))) {
        const field = FIELD_FOR[apiField];
        if (field) setError(field, { message });
      }
    });
  };

  return (
    <CustomDialog title={editing ? 'Edit Document' : 'Upload Document'} open onClose={onCancel} width="34rem">
      <Box component="form" onSubmit={handleSubmit(submit)} sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 0.5 }}>
        {/* Stacked, as the reference lays them out — one short form, read top to bottom. */}
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <FormField label="Document Name">
            <RHFInput<DocumentUploadValues> name="name" control={control} placeholder="Enter a document name" maxLength={DOCUMENT_NAME_MAX} />
          </FormField>
          <FormField label="Document Type">
            <RHFSelect<DocumentUploadValues>
              name="documentType"
              control={control}
              enableDeselect={false}
              placeholder="Select"
              items={toSelectItems(DOCUMENT_TYPES)}
            />
          </FormField>
        </Box>

        {/* `CustomFileUpload` speaks in arrays; the form holds the single item,
            since one upload is one document. Wired through `Controller` the
            same way the master-data import does it. */}
        {!editing && (
        <FormField label="File">
          <Controller
            name="file"
            control={control}
            render={({ field, fieldState }) => (
              <CustomFileUpload
                type="drag-drop"
                accept={DOCUMENT_ACCEPT}
                multiple={false}
                maxFiles={1}
                maxFileSize={DOCUMENT_MAX_BYTES}
                files={field.value ? [field.value] : []}
                onFilesChange={(files) => field.onChange(files[0] ?? null)}
                placeholder="Drop the file here, or click to browse"
                helperText={`${DOCUMENT_TYPES_LABEL}, up to ${DOCUMENT_MAX_LABEL}.`}
                hasError={!!fieldState.error}
                errorMessage={fieldState.error?.message}
              />
            )}
          />
        </FormField>
        )}

        <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1, pt: 0.5 }}>
          <CustomButton variant="outline" size="md" onClick={onCancel}>
            Cancel
          </CustomButton>
          {/* An unchanged edit has nothing to save — no request, no success toast. */}
          <CustomButton size="md" type="submit" loading={saving} disabled={!!editing && !isDirty}>
            {editing ? 'Save' : 'Upload'}
          </CustomButton>
        </Box>
      </Box>
    </CustomDialog>
  );
}
