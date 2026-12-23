import { useEffect, useRef, useState } from 'react';
import { Box, Typography } from '@mui/material';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm, useWatch } from 'react-hook-form';
import {
  CustomButton,
  CustomDrawer,
  DialogFooter,
  CustomLabel,
} from '../../../../components/common';
import { RHFInput, RHFTextArea } from '../../../../components/common/rhf-wrappers';
import { palette } from '../../../../theme/palette';
import { describeApiError } from '../../../../lib/api-error';
import {
  buildAddIcdCodeSchema,
  CODE_MAX_LENGTH,
  DESCRIPTION_MAX_LENGTH,
  type AddIcdCodeValues,
} from './add-icd10-code-schema-master';

export type { AddIcdCodeValues };

export interface AddIcd10CodeDrawerProps {
  open: boolean;
  onClose: () => void;
  /**
   * Persists the code. The drawer stays open until this resolves, so a
   * rejection can be shown against the form that caused it rather than
   * disappearing with it.
   */
  onSubmit: (values: AddIcdCodeValues) => Promise<void>;
  /**
   * Values to open with. Present means editing an existing record: the
   * drawer relabels itself and prefills, and the caller sends a PATCH
   * rather than a POST. Absent means creating.
   */
  initialValues?: AddIcdCodeValues | null;
}

const EMPTY_VALUES: AddIcdCodeValues = { code: '', description: '' };

/**
 * Create form for the ICD-10 master list, in a right-hand drawer.
 *
 * Validation is zod + `zodResolver`, and the fields are the shared RHF wrappers
 * so error text and field styling match every other form in the portal.
 */
export default function AddIcd10CodeDrawerMaster({
  open,
  onClose,
  onSubmit,
  initialValues = null,
}: AddIcd10CodeDrawerProps) {
  const {
    control,
    handleSubmit,
    reset,
  } = useForm<AddIcdCodeValues>({
    resolver: zodResolver(buildAddIcdCodeSchema()),
    defaultValues: EMPTY_VALUES,
    // Re-validate as the user fixes a field, so a corrected code clears its
    // error without waiting for another submit.
    mode: 'onTouched',
  });

  const isEditing = initialValues !== null;

  const [isSaving, setIsSaving] = useState(false);
  /* The server owns uniqueness now that the list is paginated, so its
   * rejection is shown here rather than guessed at by the form. */
  const [submitError, setSubmitError] = useState<string | null>(null);
  const formRef = useRef<HTMLFormElement>(null);

  const description = useWatch({ control, name: 'description' }) ?? '';

  /*
   * `CustomDrawer` keeps its children mounted, so the field can't rely on
   * `autoFocus` — that only fires on mount, and this form mounts once for the
   * life of the page. Focusing on each open puts the cursor where typing starts.
   *
   * Reached through the form rather than a ref on the field itself: `CustomInput`
   * renders a bare element and exposes no ref, and giving it one puts a ref in
   * its props object, which trips the compiler's refs-during-render rule
   * throughout that file.
   */
  useEffect(() => {
    if (!open) return;

    // Load the record being edited (or clear back to blank for a create). Done
    // on open because `keepMounted` means this form is never remounted, so the
    // previous record's values would otherwise still be sitting in the fields.
    reset(initialValues ?? EMPTY_VALUES);

    // One frame's delay: the drawer's own focus management runs as it opens and
    // would otherwise pull focus straight back off the field.
    const frame = requestAnimationFrame(() => {
      formRef.current?.querySelector<HTMLInputElement>('input[name="code"]')?.focus();
    });
    return () => cancelAnimationFrame(frame);
  }, [open, initialValues, reset]);

  /** The single exit path — every close runs through here, so the next open starts blank. */
  const closeAndReset = () => {
    reset(initialValues ?? EMPTY_VALUES);
    setSubmitError(null);
    onClose();
  };

  const submit = handleSubmit(async (values) => {
    setSubmitError(null);
    setIsSaving(true);
    try {
      await onSubmit(values);
      closeAndReset();
    } catch (error) {
      // Deliberately left open: closing would throw away everything typed
      // and give no clue what went wrong.
      setSubmitError(describeApiError(error, 'This code could not be saved. Please try again.'));
    } finally {
      setIsSaving(false);
    }
  });

  const descriptionLength = description.length;
  const isDescriptionOverLimit = descriptionLength > DESCRIPTION_MAX_LENGTH;

  return (
    <CustomDrawer
      open={open}
      title={isEditing ? 'Edit ICD-10 Code' : 'Add ICD-10 Code'}
      onClose={closeAndReset}
      drawerWidth={{ xs: '100vw', sm: '440px', md: '480px' }}
    >
      {/*
        `minHeight: 100%` lets the actions sit at the foot of the drawer rather
        than floating under a short form. `noValidate` leaves validation to zod
        so the browser's own bubbles never compete with the field errors.
      */}
      <Box
        component="form"
        ref={formRef}
        onSubmit={submit}
        noValidate
        sx={{ display: 'flex', flexDirection: 'column', minHeight: '100%', pb: 2 }}
      >
        <Box sx={{ flex: 1 }}>
          <Box sx={{ mb: 2.5 }}>
            <CustomLabel label="ICD-10 Code" isRequired />
            <RHFInput<AddIcdCodeValues>
              name="code"
              control={control}
              placeholder="Add ICD-10 Code"
              bgWhite
              // Hard stop at the schema's limit so the field can't take input
              // it is only going to reject.
              maxLength={CODE_MAX_LENGTH}
              autoComplete="off"
            />
            <Typography
              sx={{ mt: 0.75, fontSize: 12, color: palette.text.secondary }}
            >
              Letter, then digits — for example K21.9 or Z12.11.
            </Typography>
          </Box>

          <Box sx={{ mb: 3 }}>
            <CustomLabel label="Description" isRequired />
            <RHFTextArea<AddIcdCodeValues>
              name="description"
              control={control}
              placeholder="Enter Description..."
              minRow={6}
              maxRow={12}
              disableResize
            />
            {/* Live count rather than a silent truncation, so the limit is
                visible while typing instead of only on submit. */}
            <Typography
              sx={{
                mt: 0.75,
                fontSize: 12,
                textAlign: 'right',
                color: isDescriptionOverLimit ? palette.negative.main : palette.text.secondary,
              }}
            >
              {descriptionLength}/{DESCRIPTION_MAX_LENGTH}
            </Typography>
          </Box>
        </Box>

        {/* Pinned to the bottom of the drawer so the actions stay reachable
            without scrolling once more fields are added to this form. */}
        {submitError && (
          <Typography
            role="alert"
            sx={{
              mb: 1.5,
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
            {submitError}
          </Typography>
        )}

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
              <CustomButton variant="outline" onClick={closeAndReset} disabled={isSaving}>
                Cancel
              </CustomButton>
              <CustomButton type="submit" form={formId} loading={isSaving}>
                {isEditing ? 'Save' : 'Add'}
              </CustomButton>
            </Box>
          )}
        </DialogFooter>
      </Box>
    </CustomDrawer>

  );
}
