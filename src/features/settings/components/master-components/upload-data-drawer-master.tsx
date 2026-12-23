import { useState, useEffect } from 'react';
import { Box, Link, Tooltip, Typography } from '@mui/material';
import FileDownloadOutlinedIcon from '@mui/icons-material/FileDownloadOutlined';
import InfoOutlinedIcon from '@mui/icons-material/InfoOutlined';
import UploadFileOutlinedIcon from '@mui/icons-material/UploadFileOutlined';
import { zodResolver } from '@hookform/resolvers/zod';
import { Controller, useForm, useWatch } from 'react-hook-form';
import {
  CustomButton,
  CustomDrawer,
  DialogFooter,
  CustomFileUpload,
  CustomLabel,
} from '../../../../components/common';
import { RHFSelect } from '../../../../components/common/rhf-wrappers';
import { palette } from '../../../../theme/palette';
import type { EntityEnum } from '../../../../sdk/schemas';
import {
  IMPORT_PARTIAL_NOTE,
  IMPORT_ENCODING_NOTE,
  IMPORT_ENTITY_OPTIONS,
  IMPORT_GUIDES,
  IMPORT_MAX_BYTES,
  IMPORT_MAX_ROWS,
} from '../../constants/master-constants/master-import-constants';
import MasterImportGuide from './master-import-guide';
import {
  uploadDataSchema,
  type UploadDataValues,
} from './upload-data-schema-master';

export type { UploadDataValues };

export interface UploadDataDrawerProps {
  open: boolean;
  onClose: () => void;
  /**
   * Sends the file. The drawer stays open until this resolves, so a rejected
   * import can be read beside the form that produced it.
   */
  onSubmit: (values: UploadDataValues) => Promise<void>;
  /** Entity to open preselected — the Instrument tab's Import lands here. */
  initialEntity?: EntityEnum | null;
  /** Field-level errors returned by the API, keyed by field name. */
  fieldErrors?: Partial<Record<'file' | 'entity', string>> | null;
  /** A whole-form failure — the import ran and was rejected. */
  formError?: string | null;
}

const EMPTY_VALUES: UploadDataValues = { file: null, entity: '' };

/**
 * Downloads the entity's sample CSV.
 *
 * Built in the browser rather than fetched: there is no endpoint for it by
 * design, and the file bodies are held verbatim so they stay exactly what the
 * parser was specified against.
 */
const downloadSample = (entity: EntityEnum) => {
  const guide = IMPORT_GUIDES[entity];
  // The BOM is what makes Excel open a UTF-8 CSV as UTF-8 instead of guessing a
  // local codepage — and the API accepts a BOM, so the round trip is clean.
  const blob = new Blob([`\ufeff${guide.sampleCsv}`], {
    type: 'text/csv;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');

  link.href = url;
  link.download = guide.sampleFileName;
  link.click();

  // Released straight away: the click has already handed the data to the
  // download, and an un-revoked object URL pins the blob for the life of the page.
  URL.revokeObjectURL(url);
};

/**
 * Upload form for the Code Master CSV import.
 *
 * One upload is one file against one entity — the entity fixes `code_type` for
 * every row, which is why the CSV carries no `code_type` column and why the
 * select is single-choice.
 */
export default function UploadDataDrawerMaster({
  open,
  onClose,
  onSubmit,
  initialEntity = null,
  fieldErrors = null,
  formError = null,
}: UploadDataDrawerProps) {
  const { control, handleSubmit, reset } = useForm<UploadDataValues>({
    resolver: zodResolver(uploadDataSchema),
    defaultValues: EMPTY_VALUES,
    mode: 'onTouched',
  });

  const [isUploading, setIsUploading] = useState(false);

  /* `CustomDrawer` keeps children mounted, so the preset entity is seeded on
   * the open transition rather than on mount. An effect, not a reset during
   * render: `reset` updates the form's `Controller`s, and React refuses a
   * state update in another component while this one is rendering. */
  useEffect(() => {
    if (open) reset({ file: null, entity: initialEntity ?? '' });
  }, [open, initialEntity, reset]);

  const file = useWatch({ control, name: 'file' });
  const entity = useWatch({ control, name: 'entity' }) as EntityEnum | '';

  /* The API's errors describe the file + entity that were sent. Once either is
   * swapped or removed they no longer apply, so they are hidden from then on. */
  const [failedValues, setFailedValues] = useState<UploadDataValues | null>(null);
  const errorsApply =
    failedValues?.file === file && failedValues?.entity === entity;
  const shownFieldErrors = errorsApply ? fieldErrors : null;
  const shownFormError = errorsApply ? formError : null;

  const guide = entity ? IMPORT_GUIDES[entity] : null;

  /** The single exit path — every close runs through here, so the next open starts blank. */
  const closeAndReset = () => {
    reset(EMPTY_VALUES);
    onClose();
  };

  const submit = handleSubmit(async (values) => {
    setIsUploading(true);
    try {
      await onSubmit(values);
      closeAndReset();
    } catch {
      setFailedValues(values);
      // Held open deliberately. The page has already put the reason into
      // `formError` / `fieldErrors`; closing would take the file with it and
      // make the user re-pick it to read what went wrong.
    } finally {
      setIsUploading(false);
    }
  });

  return (
    <CustomDrawer
      open={open}
      title="Upload Data"
      onClose={closeAndReset}
      drawerWidth={{ xs: '100vw', sm: '520px', md: '560px' }}
    >
      <Box
        component="form"
        onSubmit={submit}
        noValidate
        sx={{
          display: 'flex',
          flexDirection: 'column',
          minHeight: '100%',
          pb: 2,
        }}
      >
        <Box sx={{ flex: 1 }}>
          {/* The guide follows the entity, since the columns differ. Before one
                is chosen it shows the ICD set, which is the shortest. */}
          <MasterImportGuide guide={guide ?? IMPORT_GUIDES.ICD_CODES} />

          <Box sx={{ mt: 3 }}>
            <CustomLabel label="Entity Type" isRequired />
            <RHFSelect<UploadDataValues> enableDeselect={false}
              name="entity"
              control={control}
              placeholder="Select"
              items={IMPORT_ENTITY_OPTIONS}
              bgWhite
            />
            {shownFieldErrors?.entity && (
              <Typography
                sx={{ mt: 0.75, fontSize: 12, color: palette.negative.main }}
              >
                {shownFieldErrors.entity}
              </Typography>
            )}
          </Box>

          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mt: 2 }}>
            <FileDownloadOutlinedIcon
              sx={{ fontSize: 18, color: palette.primary.main }}
            />
            <Link
              component="button"
              type="button"
              // Disabled until an entity is picked: the two samples have
              // different columns, so there is no generic one to hand over.
              disabled={!entity}
              onClick={() => entity && downloadSample(entity)}
              sx={{
                fontSize: 14,
                fontWeight: 500,
                color: entity ? palette.primary.main : palette.text.disabled,
                textDecorationColor: 'currentColor',
                cursor: entity ? 'pointer' : 'not-allowed',
              }}
            >
              Download CSV Template
            </Link>
            <Tooltip
              title={
                entity
                  ? `Columns: ${IMPORT_GUIDES[entity].headers.join(', ')}`
                  : 'Select an entity type first.'
              }
            >
              <InfoOutlinedIcon
                sx={{ fontSize: 16, color: palette.text.secondary }}
              />
            </Tooltip>
          </Box>

          <Box sx={{ mt: 2.5 }}>
            <CustomLabel label="Upload CSV file" isRequired />
            {/*
                No RHF wrapper exists for file upload, so this is the one field
                wired through `Controller` by hand. `CustomFileUpload` speaks in
                arrays; the form holds the single item, since one upload is one
                import.
              */}
            <Controller
              name="file"
              control={control}
              render={({ field, fieldState }) => (
                <CustomFileUpload
                  type="drag-drop"
                  accept=".csv"
                  multiple={false}
                  maxFiles={1}
                  maxFileSize={IMPORT_MAX_BYTES}
                  files={field.value ? [field.value] : []}
                  onFilesChange={(files) => field.onChange(files[0] ?? null)}
                  placeholder="Drop your CSV here, or click to browse"
                  helperText={`.csv, up to 5MB and ${IMPORT_MAX_ROWS.toLocaleString()} rows.`}
                  icon={
                    <UploadFileOutlinedIcon
                      sx={{ fontSize: 28, color: palette.text.secondary }}
                    />
                  }
                  hasError={!!fieldState.error || !!shownFieldErrors?.file}
                  errorMessage={fieldState.error?.message ?? shownFieldErrors?.file}
                />
              )}
            />
          </Box>

          {/* Repeated outside the collapsible guide: these are the two rules
                that cost people an upload, and the guide can be collapsed. */}
          <Typography
            sx={{
              mt: 2,
              fontSize: 12,
              lineHeight: 1.6,
              color: palette.text.secondary,
            }}
          >
            {IMPORT_PARTIAL_NOTE}
          </Typography>
          <Typography
            sx={{
              mt: 1,
              fontSize: 12,
              lineHeight: 1.6,
              color: palette.text.secondary,
            }}
          >
            {IMPORT_ENCODING_NOTE}
          </Typography>

          {shownFormError && (
            <Typography
              role="alert"
              sx={{
                mt: 2,
                px: 1.5,
                py: 1,
                fontSize: 13,
                lineHeight: 1.5,
                borderRadius: '8px',
                color: palette.negative.main,
                backgroundColor: palette.negative['01'],
                border: `1px solid ${palette.negative['05']}`,
              }}
            >
              {shownFormError}
            </Typography>
          )}
        </Box>

        <DialogFooter>
          {(formId) => (
            <Box
              sx={{
                display: 'flex',
                justifyContent: 'flex-end',
                gap: 1.5,
                pt: 2,
                pb: 2,
                backgroundColor: palette.background.default,
                borderTop: `1px solid ${palette.divider}`,
              }}
            >
              <CustomButton
                variant="outline"
                onClick={closeAndReset}
                disabled={isUploading}
              >
                Cancel
              </CustomButton>
              <CustomButton
                type="submit" form={formId}
                loading={isUploading}
                disabled={!file || !entity}
              >
                Upload
              </CustomButton>
            </Box>
          )}
        </DialogFooter>
      </Box>
    </CustomDrawer>
  );
}
