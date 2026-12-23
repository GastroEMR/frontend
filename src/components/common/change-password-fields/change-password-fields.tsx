import { Box, Typography } from '@mui/material';
import type { Control } from 'react-hook-form';
import type { ChangePasswordValues } from '../../../lib/change-password-schema';
import { palette } from '../../../theme/palette';
import CustomLabel from '../custom-label/custom-label';
import { RHFInput } from '../rhf-wrappers';

/** Current, new, confirm — the body of both portals' change-password forms. */
export default function ChangePasswordFields({ control }: { control: Control<ChangePasswordValues> }) {
  const fields = [
    { name: 'current_password', label: 'Current Password', placeholder: 'Enter your current password' },
    { name: 'new_password', label: 'New Password', placeholder: 'At least 8 characters' },
    { name: 'confirm_password', label: 'Confirm Password', placeholder: 'Re-enter the new password' },
  ] as const;

  return (
    <>
      {fields.map((field) => (
        <Box key={field.name}>
          <CustomLabel label={field.label} isRequired />
          <RHFInput<ChangePasswordValues>
            name={field.name}
            control={control}
            placeholder={field.placeholder}
            isPassword
            bgWhite
          />
        </Box>
      ))}
      <Typography sx={{ fontSize: 12, color: palette.text.secondary }}>
        Changing your password signs you out everywhere, including here.
      </Typography>
    </>
  );
}
