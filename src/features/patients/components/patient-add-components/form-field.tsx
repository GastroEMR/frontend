import type { ReactNode } from 'react';
import { Box, type SxProps, type Theme } from '@mui/material';
import { CustomLabel } from '../../../../components/common';

interface FormFieldProps {
  label: string;
  required?: boolean;
  /** Usually a grid-span override (e.g. `wideSx`). */
  sx?: SxProps<Theme>;
  children: ReactNode;
}

/**
 * Label over field, once — `CustomInput` has no label of its own, and sixty
 * fields each hand-pairing `CustomLabel` is how labels drift.
 */
export default function FormField({ label, required, sx, children }: FormFieldProps) {
  return (
    <Box sx={{ minWidth: 0, ...((sx as object) ?? {}) }}>
      <CustomLabel label={label} isRequired={required} />
      {children}
    </Box>
  );
}
