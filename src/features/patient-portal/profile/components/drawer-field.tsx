import type { ReactNode } from 'react';
import { Box, type SxProps, type Theme } from '@mui/material';
import { CustomLabel } from '../../../../components/common';

/**
 * Label over control, once.
 *
 * The portal's write drawers were pairing `CustomLabel` with a field by hand,
 * fourteen times in Edit Profile alone — which is how a required mark ends up
 * on a field the schema does not require, and how one label gets a different
 * margin from the rest. The EHR's registration form solved it the same way
 * (`patient-add-components/form-field.tsx`); this is that, for a drawer.
 *
 * Sibling to `profile-field.tsx`, which is its READ-ONLY twin on the screen
 * behind the drawer. Two components rather than one with a mode flag: one puts
 * a value on the page, the other puts a control in a form, and the props they
 * would share is the label alone.
 */
export default function DrawerField({
  label,
  required,
  sx,
  children,
}: {
  label: string;
  /** Must match the zod schema. A mark on an optional field is a lie. */
  required?: boolean;
  /** Usually a grid-span override for a field that wants the full row. */
  sx?: SxProps<Theme>;
  children: ReactNode;
}) {
  return (
    <Box sx={{ minWidth: 0, ...((sx as object) ?? {}) }}>
      <CustomLabel label={label} isRequired={required} />
      {children}
    </Box>
  );
}
