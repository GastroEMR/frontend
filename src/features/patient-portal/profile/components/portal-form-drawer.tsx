import type { FormEventHandler, ReactNode } from 'react';
import { Box, Typography } from '@mui/material';
import { CustomButton, CustomDrawer, DialogFooter } from '../../../../components/common';
import { palette } from '../../../../theme/palette';

/**
 * The frame every portal write form sits in.
 *
 * Three drawers were repeating the same four things — an error string in
 * state, a banner to show it, a close that resets the form and clears the
 * error, and a Cancel/Submit footer. That is the whole of this file, and what
 * is left in each drawer is its own fields.
 *
 * `error` is optional: the drawers that toast failures through the page's
 * snackbar have nothing to put in the banner.
 */
export default function PortalFormDrawer({
  open,
  title,
  onClose,
  onSubmit,
  error,
  submitLabel,
  isSubmitting,
  width,
  children,
}: {
  open: boolean;
  title: string;
  /** Already resets the form and clears the error — see each caller's `close`. */
  onClose: () => void;
  onSubmit: FormEventHandler<HTMLFormElement>;
  error?: string;
  submitLabel: string;
  isSubmitting: boolean;
  width?: Partial<Record<'xs' | 'sm' | 'md' | 'lg', string>>;
  children: ReactNode;
}) {
  return (
    <CustomDrawer title={title} open={open} onClose={onClose} drawerWidth={width}>
      {/* A column that fills the drawer, so a short form (Change Password) still
          has its buttons at the bottom rather than hanging under the last field. */}
      <Box
        component="form"
        onSubmit={onSubmit}
        noValidate
        sx={{ display: 'flex', flexDirection: 'column', gap: 2, minHeight: '100%' }}
      >
        {error && (
          <Typography
            role="alert"
            sx={{
              px: 1.5,
              py: 1,
              borderRadius: 1,
              fontSize: 13,
              backgroundColor: palette.negative['01'],
              color: palette.negative['70'],
            }}
          >
            {error}
          </Typography>
        )}

        {children}

        {/* In the drawer's fixed footer: Edit Profile and Add Insurance are long, and Save stays in view. */}
        <DialogFooter>
          {(formId) => (
            <Box
              sx={{
                display: 'flex',
                justifyContent: 'flex-end',
                gap: 1.5,
                py: 2,
                borderTop: `1px solid ${palette.divider}`,
              }}
            >
              <CustomButton variant="outline" onClick={onClose} type="button">
                Cancel
              </CustomButton>
              <CustomButton type="submit" form={formId} loading={isSubmitting}>
                {submitLabel}
              </CustomButton>
            </Box>
          )}
        </DialogFooter>
      </Box>
    </CustomDrawer>
  );
}
