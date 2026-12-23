import { useState, type ReactNode } from 'react';
import { Box, IconButton, Tooltip, type SxProps, type Theme } from '@mui/material';
import { useController, type Control, type FieldValues, type Path } from 'react-hook-form';
import CustomButton from '../custom-buttons/custom-buttons';
import CustomDialog from '../custom-dialog/custom-dialog';
import { compactDialogBodySx, compactDialogFooterSx, compactDialogSx } from '../custom-dialog/widgets/compact-dialog-styles';
import CustomInput from '../custom-input/custom-input';
import CustomLabel from '../custom-label/custom-label';
import CustomTextArea from '../custom-text-area/custom-textarea';
import MaterialSymbol from '../material-symbol/material-symbol';
import { RHFInput } from '../rhf-wrappers';
import { checkNote, NOTE_MAX } from './skip-note';
import { noteActionSx, skipLabelRowSx, skipLinkSx } from './skippable-field-styles';

interface SkippableFieldProps<T extends FieldValues> {
  control: Control<T>;
  label: string;
  name: Path<T>;
  /** A string field of its own holding the reason; never written into `name`. */
  noteName: Path<T>;
  /** Offers "Skip & add note" only while the field is required. */
  required: boolean;
  placeholder: string;
  phone?: boolean;
  isEmail?: boolean;
  hint?: ReactNode;
  /** Beside the label, before the link (the referral form's OCR confidence). */
  labelExtra?: ReactNode;
  sx?: SxProps<Theme>;
}

/**
 * A required contact field the patient may not have. "Skip & add note" asks
 * why; the note then stands in the (disabled) input, with edit and remove —
 * removing it brings the input back. The note is its own form value
 * (`emailNote` / `mobileNote`), never written into the field itself.
 */
export default function SkippableField<T extends FieldValues>({
  control, label, name, noteName, required, placeholder, phone, isEmail, hint, labelExtra, sx,
}: SkippableFieldProps<T>) {
  const { field: value } = useController({ control, name });
  const { field: note } = useController({ control, name: noteName });
  const [dialog, setDialog] = useState<{ draft: string; error?: string } | null>(null);
  const noteText = String(note.value ?? '');
  const hasNote = Boolean(noteText);

  const save = () => {
    if (!dialog) return;
    const checked = checkNote(dialog.draft);
    if ('error' in checked) { setDialog({ ...dialog, error: checked.error }); return; }
    note.onChange(checked.note as T[Path<T>]);
    // After the note, so revalidating the field sees it and clears "is required".
    value.onChange('' as T[Path<T>]);
    setDialog(null);
  };

  return (
    <Box sx={{ minWidth: 0, ...((sx as object) ?? {}) }}>
      <Box sx={skipLabelRowSx}>
        <CustomLabel label={label} isRequired={required} />
        {labelExtra}
        {required && !hasNote && (
          <Box component="button" type="button" sx={skipLinkSx} onClick={() => setDialog({ draft: '' })}>
            Skip & add note
          </Box>
        )}
      </Box>

      {hasNote ? (
        // The note rarely fits the box; hovering reads it whole.
        <Tooltip title={noteText} placement="top-start"><Box>
        <CustomInput
          name={noteName}
          value={noteText}
          onChange={() => undefined}
          placeholder=""
          disableField
          InputProps={{
            endAdornment: (
              <Box sx={{ display: 'flex', gap: 0.5 }}>
                <Tooltip title="Edit note">
                  <IconButton size="small" sx={noteActionSx} aria-label={`Edit ${label} note`} onClick={() => setDialog({ draft: noteText })}>
                    <MaterialSymbol name="edit" size={18} />
                  </IconButton>
                </Tooltip>
                <Tooltip title={`Remove note and enter ${label}`}>
                  <IconButton size="small" sx={noteActionSx} aria-label={`Remove ${label} note`} onClick={() => note.onChange('' as T[Path<T>])}>
                    <MaterialSymbol name="close" size={18} />
                  </IconButton>
                </Tooltip>
              </Box>
            ),
          }}
        />
        </Box></Tooltip>
      ) : (
        <RHFInput<T> name={name} control={control} placeholder={placeholder} phone={phone} isEmail={isEmail} />
      )}
      {!hasNote && hint}

      <CustomDialog
        open={dialog !== null}
        title={`Add Note for ${label}`}
        onClose={() => setDialog(null)}
        closeOnEscape
        width={{ xs: '92vw', sm: 560 }}
        sx={compactDialogSx}
      >
        <Box sx={compactDialogBodySx}>
          <CustomTextArea
            name={noteName}
            placeholder="Type here"
            value={dialog?.draft ?? ''}
            onChange={(e) => setDialog({ draft: e.target.value })}
            minRow={4}
            maxLength={NOTE_MAX}
            hasError={Boolean(dialog?.error)}
            errorMessage={dialog?.error}
          />
        </Box>
        <Box sx={compactDialogFooterSx}>
          <CustomButton variant="outline" onClick={() => setDialog(null)}>Cancel</CustomButton>
          <CustomButton onClick={save}>{hasNote ? 'Update Note' : 'Add Note'}</CustomButton>
        </Box>
      </CustomDialog>
    </Box>
  );
}
